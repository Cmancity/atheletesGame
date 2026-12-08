import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeName } from "@/lib/normalizeName";
import { findFuzzyMatch, isFuzzyMatch } from "@/lib/fuzzyMatch";
import { sortSports, type Status } from "@/lib/constants";

type ValidateBody = {
  name?: string;
  sports?: string[];
  status?: Status;
  alreadyAccepted?: string[];
};

function isActiveFilter(status: Status): boolean | undefined {
  if (status === "active") return true;
  if (status === "inactive") return false;
  return undefined;
}

export async function POST(request: Request) {
  const body = (await request.json()) as ValidateBody;
  const { name, sports, status, alreadyAccepted } = body;

  if (!name || !sports?.length || (status !== "active" && status !== "inactive" && status !== "any")) {
    return NextResponse.json({ valid: false, reason: "bad_request" as const }, { status: 400 });
  }

  const normalizedQuery = normalizeName(name);
  if (!normalizedQuery) {
    return NextResponse.json({ valid: false, reason: "not_found" as const });
  }

  const normalizedAccepted = (alreadyAccepted ?? []).map(normalizeName);
  if (normalizedAccepted.some((accepted) => isFuzzyMatch(normalizedQuery, accepted))) {
    return NextResponse.json({ valid: false, reason: "duplicate" as const });
  }

  const isActive = isActiveFilter(status);
  const candidates = await prisma.athlete.findMany({
    where: {
      sport: { in: sortSports(sports) },
      ...(isActive === undefined ? {} : { isActive }),
    },
    select: { name: true, normalizedName: true },
  });

  const match = findFuzzyMatch(normalizedQuery, candidates);
  if (!match) {
    return NextResponse.json({ valid: false, reason: "not_found" as const });
  }

  return NextResponse.json({ valid: true as const, matchedName: match.name });
}
