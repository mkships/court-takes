import "server-only";
import type { FanTakes, Picks } from "./day";

/**
 * The one place the recap and Track Record get fans' picks from. Saved picks are not in
 * the database yet, so every page shows its "no picks" side until these three are filled.
 */

/** The signed-in or guest fan's picks for these matches. */
export async function loadMyPicks(matchIds: string[]): Promise<Picks> {
  void matchIds;
  return {};
}

/** Every Daily Eight pick this fan has made. */
export async function loadMyDays(): Promise<{ day: string; matchId: string; side: "a" | "b" }[]> {
  return [];
}

/** How fans split on matches whose picks are locked. */
export async function loadFanTakes(matchIds: string[]): Promise<FanTakes> {
  void matchIds;
  return {};
}
