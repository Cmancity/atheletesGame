export const GAME_TARGET = 100;

export const SPORTS = ["NFL", "NBA", "MLB", "NHL"] as const;
export type Sport = (typeof SPORTS)[number];

export type Status = "active" | "inactive" | "any";

export function sortSports(sports: string[]): string[] {
  return [...new Set(sports.map((s) => s.toUpperCase()))].sort();
}

export function buildConfigKey(status: Status, sports: string[]): string {
  return `${status}:${sortSports(sports).join(",")}`;
}
