export const GAME_TARGET = 100;

export const SPORTS = ["NFL", "NBA", "MLB", "NHL"] as const;
export type Sport = (typeof SPORTS)[number];

export type Mode = "current" | "alltime";

export function sortSports(sports: string[]): string[] {
  return [...new Set(sports.map((s) => s.toUpperCase()))].sort();
}

export function buildConfigKey(mode: Mode, sports: string[]): string {
  return `${mode}:${sortSports(sports).join(",")}`;
}
