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

/** Finds the first candidate whose normalizedName fuzzy-matches `normalizedQuery`, exact matches preferred. */
export function findFuzzyMatch<T extends { normalizedName: string }>(
  normalizedQuery: string,
  candidates: T[]
): T | undefined {
  const exact = candidates.find((c) => c.normalizedName === normalizedQuery);
  if (exact) return exact;
  return candidates.find((c) => isFuzzyMatch(normalizedQuery, c.normalizedName));
}
