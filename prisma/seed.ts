import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../app/generated/prisma/client";
import { normalizeName } from "../lib/normalizeName";
import { LEGENDS } from "./seedData/legends";
import { CURRENT_STARS } from "./seedData/currentStars";

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./dev.db",
});
const prisma = new PrismaClient({ adapter });

const API_BASE = "https://www.thesportsdb.com/api/v1/json/123";
const LEAGUES = ["NFL", "NBA", "MLB", "NHL"];

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJsonWithRetry<T>(url: string, retries = 3): Promise<T> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(url);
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

type UpsertInput = { name: string; sport: string; isActive: boolean; team?: string };

async function upsertAthlete({ name, sport, isActive, team }: UpsertInput) {
  const normalizedName = normalizeName(name);
  if (!normalizedName) return;
  await prisma.athlete.upsert({
    where: { sport_normalizedName: { sport, normalizedName } },
    update: { isActive, team: team ?? undefined },
    create: { name, normalizedName, sport, isActive, team },
  });
}

async function seedFromApi(sport: string) {
  await sleep(3000); // stay well under the free-tier rate limit between leagues
  const teamsData = await fetchJsonWithRetry<{ teams?: { idTeam: string; strTeam: string }[] }>(
    `${API_BASE}/search_all_teams.php?l=${sport}`
  );
  const teams = teamsData.teams ?? [];
  console.log(`[${sport}] fetched ${teams.length} teams from API (free tier caps this)`);

  for (const team of teams) {
    await sleep(3000);
    const playersData = await fetchJsonWithRetry<{ player?: { strPlayer: string }[] }>(
      `${API_BASE}/lookup_all_players.php?id=${team.idTeam}`
    );
    const players = playersData.player ?? [];
    for (const p of players) {
      await upsertAthlete({ name: p.strPlayer, sport, isActive: true, team: team.strTeam });
    }
    console.log(`[${sport}] ${team.strTeam}: ${players.length} players`);
  }
}

async function seedCurated(data: Record<string, string[]>, isActive: boolean, label: string) {
  for (const [sport, names] of Object.entries(data)) {
    for (const name of names) {
      await upsertAthlete({ name, sport, isActive });
    }
    console.log(`[${sport}] seeded ${names.length} curated ${label} entries`);
  }
}

async function main() {
  for (const league of LEAGUES) {
    try {
      await seedFromApi(league);
    } catch (err) {
      console.error(`[${league}] API seed failed, continuing with curated data only:`, err);
    }
  }

  await seedCurated(CURRENT_STARS, true, "current-star");
  await seedCurated(LEGENDS, false, "legend");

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
