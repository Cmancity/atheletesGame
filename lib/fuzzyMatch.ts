import { distance } from "fastest-levenshtein";

function threshold(name: string): number {
  if (name.length < 8) return 1;
  if (name.length < 14) return 2;
  return 3;
}

/** Returns true if `a` and `b` (already normalized) are close enough to count as the same name. */
export function isFuzzyMatch(a: string, b: string): boolean {
  if (a === b) return true;
  const maxLen = Math.max(a.length, b.length);
  if (Math.abs(a.length - b.length) > threshold(a) + 1) return false;
  return distance(a, b) <= Math.min(threshold(a), threshold(b)) && maxLen > 0;
}

/**
 * Finds the best candidate whose normalizedName matches `normalizedQuery`, exact matches
 * preferred. Single pass over `candidates` — pools can run into the tens of thousands
 * (e.g. NFL's full history), so this avoids scanning twice.
 */
export function findFuzzyMatch<T extends { normalizedName: string }>(
  normalizedQuery: string,
  candidates: T[]
): T | undefined {
  let fuzzyMatch: T | undefined;
  for (const candidate of candidates) {
    if (candidate.normalizedName === normalizedQuery) return candidate;
    if (!fuzzyMatch && isFuzzyMatch(normalizedQuery, candidate.normalizedName)) {
      fuzzyMatch = candidate;
    }
  }
  return fuzzyMatch;
}
