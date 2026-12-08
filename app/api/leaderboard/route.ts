import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildConfigKey, sortSports, type Status } from "@/lib/constants";

function isValidStatus(value: unknown): value is Status {
  return value === "active" || value === "inactive" || value === "any";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sports = (searchParams.get("sports") ?? "").split(",").filter(Boolean);
  const status = searchParams.get("status");

  if (!sports.length || !isValidStatus(status)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const configKey = buildConfigKey(status, sports);
  const entries = await prisma.leaderboardEntry.findMany({
    where: { configKey },
    orderBy: { elapsedMs: "asc" },
    take: 50,
    select: { playerName: true, elapsedMs: true, createdAt: true },
  });

  return NextResponse.json({ configKey, entries });
}

type SubmitBody = {
  playerName?: string;
  elapsedMs?: number;
  sports?: string[];
  status?: Status;
};

export async function POST(request: Request) {
  const body = (await request.json()) as SubmitBody;
  const { playerName, elapsedMs, sports, status } = body;

  if (
    !playerName?.trim() ||
    typeof elapsedMs !== "number" ||
    elapsedMs <= 0 ||
    !sports?.length ||
    !isValidStatus(status)
  ) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const sortedSports = sortSports(sports);
  const configKey = buildConfigKey(status, sortedSports);

  const entry = await prisma.leaderboardEntry.create({
    data: {
      playerName: playerName.trim().slice(0, 40),
      elapsedMs: Math.round(elapsedMs),
      status,
      sports: sortedSports.join(","),
      configKey,
    },
  });

  return NextResponse.json({ entry });
}
