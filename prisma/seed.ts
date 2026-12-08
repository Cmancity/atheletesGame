import "dotenv/config";
import { parse } from "csv-parse/sync";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../app/generated/prisma/client";
import { normalizeName } from "../lib/normalizeName";
import { LEGENDS } from "./seedData/legends";
import { CURRENT_STARS } from "./seedData/currentStars";

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./dev.db",
});
const prisma = new PrismaClient({ adapter });

const CURRENT_YEAR = new Date().getFullYear();
const SPORTSDB_BASE = "https://www.thesportsdb.com/api/v1/json/123";
const BALLDONTLIE_KEY = process.env.BALLDONTLIE_API_KEY;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJsonWithRetry<T>(url: string, init: RequestInit = {}, retries = 3): Promise<T> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(url, init);
    const contentType = res.headers.get("content-type") ?? "";
    if (res.ok && contentType.includes("json")) {
      return (await res.json()) as T;
    }
    if (attempt === retries) {
      throw new Error(`Non-JSON response from ${url} (status ${res.status})`);
    }
    const backoffMs = 15000 * (attempt + 1);
    console.warn(`  request to ${url} failed (status ${res.status}), retrying in ${backoffMs / 1000}s...`);
    await sleep(backoffMs);
  }
  throw new Error("unreachable");
}

async function fetchTextWithRetry(url: string, retries = 3): Promise<string> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(url);
    if (res.ok) return await res.text();
    if (attempt === retries) {
      throw new Error(`Failed to fetch ${url} (status ${res.status})`);
    }
    const backoffMs = 15000 * (attempt + 1);
    console.warn(`  request to ${url} failed (status ${res.status}), retrying in ${backoffMs / 1000}s...`);
    await sleep(backoffMs);
  }
  throw new Error("unreachable");
}

type UpsertInput = { name: string; sport: string; isActive: boolean; team?: string };

/**
 * Upserts never downgrade isActive:true -> false. The same normalized name can
 * legitimately come from multiple passes/sources (homonyms, or a player present
 * in both a historical dataset and a current-roster pass); whichever pass says
 * "active" wins, regardless of ordering.
 */
async function upsertAthlete({ name, sport, isActive, team }: UpsertInput) {
  const normalizedName = normalizeName(name);
  if (!normalizedName) return;

  const existing = await prisma.athlete.findUnique({
    where: { sport_normalizedName: { sport, normalizedName } },
  });
  const finalIsActive = existing ? existing.isActive || isActive : isActive;

  await prisma.athlete.upsert({
    where: { sport_normalizedName: { sport, normalizedName } },
    update: { isActive: finalIsActive, team: team ?? undefined },
    create: { name, normalizedName, sport, isActive: finalIsActive, team },
  });
}

// ---------------------------------------------------------------------------
// NFL — nflverse players.csv: comprehensive, one file, covers active + all-time
// ---------------------------------------------------------------------------
async function seedNFL() {
  const csvText = await fetchTextWithRetry(
    "https://github.com/nflverse/nflverse-data/releases/download/players/players.csv"
  );
  const rows = parse(csvText, { columns: true, skip_empty_lines: true }) as Record<string, string>[];

  let count = 0;
  for (const row of rows) {
    const name = row.display_name?.trim();
    if (!name) continue;
    const isActive = row.status === "ACT" && Number(row.last_season) >= CURRENT_YEAR - 1;
    await upsertAthlete({ name, sport: "NFL", isActive });
    count++;
  }
  console.log(`[NFL] seeded ${count} players from nflverse (full history + active flag)`);
}

// ---------------------------------------------------------------------------
// MLB — Lahman historical database (all-time) + MLB Stats API (current active)
// ---------------------------------------------------------------------------
async function seedMLBHistorical() {
  const csvText = await fetchTextWithRetry(
    "https://raw.githubusercontent.com/orrski/baseballdatabank/master/core/Master.csv"
  );
  const rows = parse(csvText, { columns: true, skip_empty_lines: true }) as Record<string, string>[];

  let count = 0;
  for (const row of rows) {
    const name = `${row.nameFirst ?? ""} ${row.nameLast ?? ""}`.trim();
    if (!name) continue;
    await upsertAthlete({ name, sport: "MLB", isActive: false });
    count++;
  }
  console.log(`[MLB] seeded ${count} historical players from the Lahman database (1871-2016)`);
}

async function seedMLBActive() {
  const data = await fetchJsonWithRetry<{ people?: { fullName: string; active: boolean }[] }>(
    `https://statsapi.mlb.com/api/v1/sports/1/players?season=${CURRENT_YEAR}`
  );
  const people = (data.people ?? []).filter((p) => p.active);
  for (const p of people) {
    await upsertAthlete({ name: p.fullName, sport: "MLB", isActive: true });
  }
  console.log(`[MLB] seeded ${people.length} active players from the MLB Stats API (${CURRENT_YEAR} season)`);
}

// ---------------------------------------------------------------------------
// NHL — official api-web.nhle.com roster per team: full current rosters, no cap
// ---------------------------------------------------------------------------
const NHL_TEAMS = [
  "ANA", "BOS", "BUF", "CGY", "CAR", "CHI", "COL", "CBJ", "DAL", "DET",
  "EDM", "FLA", "LAK", "MIN", "MTL", "NSH", "NJD", "NYI", "NYR", "OTT",
  "PHI", "PIT", "SJS", "SEA", "STL", "TBL", "TOR", "UTA", "VAN", "VGK",
  "WSH", "WPG",
];

type NhlPlayer = { firstName: { default: string }; lastName: { default: string } };

async function seedNHLActive() {
  let count = 0;
  for (const abbr of NHL_TEAMS) {
    await sleep(500);
    const roster = await fetchJsonWithRetry<{
      forwards?: NhlPlayer[];
      defensemen?: NhlPlayer[];
      goalies?: NhlPlayer[];
    }>(`https://api-web.nhle.com/v1/roster/${abbr}/current`);
    const players = [...(roster.forwards ?? []), ...(roster.defensemen ?? []), ...(roster.goalies ?? [])];
    for (const p of players) {
      const name = `${p.firstName.default} ${p.lastName.default}`.trim();
      await upsertAthlete({ name, sport: "NHL", isActive: true, team: abbr });
    }
    count += players.length;
  }
  console.log(`[NHL] seeded ${count} active players across ${NHL_TEAMS.length} teams`);
}

// NHL's own stats REST API has full history back to 1917-18, but caps any single
// query at 10,000 total rows. Scoping each query to one season sidesteps that —
// a season has at most ~900 skaters / ~100 goalies, nowhere near the cap.
async function seedNHLHistorical() {
  let count = 0;
  for (let startYear = 1917; startYear < CURRENT_YEAR; startYear++) {
    const seasonId = `${startYear}${startYear + 1}`;
    await sleep(300);
    const skaters = await fetchJsonWithRetry<{ data?: { skaterFullName: string }[] }>(
      `https://api.nhle.com/stats/rest/en/skater/summary?limit=1000&start=0&sort=playerId&cayenneExp=${encodeURIComponent(
        `gameTypeId=2 and seasonId=${seasonId}`
      )}`
    ).catch(() => ({ data: [] }));

    await sleep(300);
    const goalies = await fetchJsonWithRetry<{ data?: { goalieFullName: string }[] }>(
      `https://api.nhle.com/stats/rest/en/goalie/summary?limit=1000&start=0&sort=playerId&cayenneExp=${encodeURIComponent(
        `gameTypeId=2 and seasonId=${seasonId}`
      )}`
    ).catch(() => ({ data: [] }));

    for (const s of skaters.data ?? []) {
      await upsertAthlete({ name: s.skaterFullName, sport: "NHL", isActive: false });
      count++;
    }
    for (const g of goalies.data ?? []) {
      await upsertAthlete({ name: g.goalieFullName, sport: "NHL", isActive: false });
      count++;
    }
  }
  console.log(`[NHL] seeded ${count} historical player-season rows (1917-${CURRENT_YEAR}) from the NHL stats API`);
}

// ---------------------------------------------------------------------------
// NBA — balldontlie full player list (all-time) + TheSportsDB current rosters
// (balldontlie's free tier has no active/retired flag, so active status comes
// from a separate current-roster source, looked up team-by-team by name to
// avoid TheSportsDB's 10-team-per-list cap on its bulk league endpoint)
// ---------------------------------------------------------------------------
async function seedNBAHistorical() {
  if (!BALLDONTLIE_KEY) {
    console.warn("[NBA] BALLDONTLIE_API_KEY not set — skipping comprehensive historical import");
    return;
  }

  type Player = { first_name: string; last_name: string };
  type Page = { data: Player[]; meta: { next_cursor: number | null } };

  let cursor: number | undefined;
  let count = 0;
  for (;;) {
    const url = new URL("https://api.balldontlie.io/v1/players");
    url.searchParams.set("per_page", "100");
    if (cursor !== undefined) url.searchParams.set("cursor", String(cursor));

    const page = await fetchJsonWithRetry<Page>(url.toString(), {
      headers: { Authorization: BALLDONTLIE_KEY },
    });
    for (const p of page.data) {
      const name = `${p.first_name} ${p.last_name}`.trim();
      await upsertAthlete({ name, sport: "NBA", isActive: false });
      count++;
    }
    if (!page.data.length || page.meta.next_cursor == null) break;
    cursor = page.meta.next_cursor;
    await sleep(13000); // free tier: 5 requests/min
  }
  console.log(`[NBA] seeded ${count} players from balldontlie (full history)`);
}

const NBA_TEAMS = [
  "Atlanta Hawks", "Boston Celtics", "Brooklyn Nets", "Charlotte Hornets", "Chicago Bulls",
  "Cleveland Cavaliers", "Dallas Mavericks", "Denver Nuggets", "Detroit Pistons", "Golden State Warriors",
  "Houston Rockets", "Indiana Pacers", "Los Angeles Clippers", "Los Angeles Lakers", "Memphis Grizzlies",
  "Miami Heat", "Milwaukee Bucks", "Minnesota Timberwolves", "New Orleans Pelicans", "New York Knicks",
  "Oklahoma City Thunder", "Orlando Magic", "Philadelphia 76ers", "Phoenix Suns", "Portland Trail Blazers",
  "Sacramento Kings", "San Antonio Spurs", "Toronto Raptors", "Utah Jazz", "Washington Wizards",
];

async function seedNBAActive() {
  let count = 0;
  for (const teamName of NBA_TEAMS) {
    await sleep(2000);
    const teamsData = await fetchJsonWithRetry<{
      teams?: { idTeam: string; strTeam: string; strSport: string; strLeague: string }[];
    }>(`${SPORTSDB_BASE}/searchteams.php?t=${encodeURIComponent(teamName)}`);
    const team = (teamsData.teams ?? []).find((t) => t.strSport === "Basketball" && t.strLeague === "NBA");
    if (!team) {
      console.warn(`[NBA] could not resolve team id for "${teamName}"`);
      continue;
    }

    await sleep(2000);
    const playersData = await fetchJsonWithRetry<{ player?: { strPlayer: string }[] }>(
      `${SPORTSDB_BASE}/lookup_all_players.php?id=${team.idTeam}`
    );
    const players = playersData.player ?? [];
    for (const p of players) {
      await upsertAthlete({ name: p.strPlayer, sport: "NBA", isActive: true, team: team.strTeam });
    }
    count += players.length;
  }
  console.log(`[NBA] seeded ${count} active players across ${NBA_TEAMS.length} teams (capped at 10/team by the free API tier)`);
}

// ---------------------------------------------------------------------------
// Curated supplemental lists — cheap safety net, run last
// ---------------------------------------------------------------------------
async function seedCurated(data: Record<string, string[]>, isActive: boolean, label: string) {
  for (const [sport, names] of Object.entries(data)) {
    for (const name of names) {
      await upsertAthlete({ name, sport, isActive });
    }
    console.log(`[${sport}] seeded ${names.length} curated ${label} entries`);
  }
}

async function main() {
  const steps: [string, () => Promise<void>][] = [
    ["NFL", seedNFL],
    ["MLB historical", seedMLBHistorical],
    ["MLB active", seedMLBActive],
    ["NHL active", seedNHLActive],
    ["NHL historical", seedNHLHistorical],
    ["NBA historical", seedNBAHistorical],
    ["NBA active", seedNBAActive],
  ];

  // SEED_ONLY=label1,label2 restricts a run to specific steps (handy for adding
  // one new source without re-running the slow/rate-limited ones). Unset = all.
  const only = process.env.SEED_ONLY?.split(",").map((s) => s.trim().toLowerCase());
  const runCurated = !only || only.includes("curated");

  for (const [label, step] of steps) {
    if (only && !only.includes(label.toLowerCase())) continue;
    try {
      await step();
    } catch (err) {
      console.error(`[${label}] seed step failed, continuing:`, err);
    }
  }

  if (runCurated) {
    await seedCurated(CURRENT_STARS, true, "current-star");
    await seedCurated(LEGENDS, false, "legend");
  }

  const totals = await prisma.athlete.groupBy({
    by: ["sport", "isActive"],
    _count: { _all: true },
  });
  console.log("Seed complete. Totals:", totals);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
