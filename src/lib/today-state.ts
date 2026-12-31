"use client";

import { useSyncExternalStore } from "react";
import { PRACTICE, type Picks } from "./recap/day";
import { encodePicks } from "./share/code";
import { useTakes } from "./takes";
import type { BoardMatch, Day } from "./types";

/**
 * Where a match is, for everything that draws one:
 * - `open`: takes picks.
 * - `locked`: could have started, so picks are closed. The scores haven't shown it under way yet.
 * - `playing`: was under way when the scores were last updated.
 * - `over`: show the result.
 */
export type MatchState = "open" | "locked" | "playing" | "over";

export function stateOf(match: BoardMatch, { now, revealed }: { now: number; revealed: boolean }): MatchState {
  if (!match.real) return revealed ? "over" : "open";
  if (match.outcome) return "over";
  if (match.inPlay) return "playing";
  return match.startsAt && Date.parse(match.startsAt) <= now ? "locked" : "open";
}

/** The link for a day's picks, once nothing is left to pick. A real day may have matches that locked without a pick. */
export function shareOf(day: Pick<Day, "id" | "practice">, eight: BoardMatch[], picks: Picks): { day: string; code: string } | null {
  if (!eight.some((m) => picks[m.id])) return null;
  const places = eight.map((m, i) => ({ id: m.id, position: m.position ?? i + 1 }));
  return { day: day.practice ? PRACTICE : day.id, code: encodePicks({ matches: places }, picks) };
}

/** Checked often enough that a pick button closes when its match could start. The server checks again. */
function everyTenSeconds(tick: () => void) {
  const timer = setInterval(tick, 10_000);
  return () => clearInterval(timer);
}
const minute = () => Math.floor(Date.now() / 60_000) * 60_000;

/** The fan's picks and the state of each match, for one day. */
export function useDay(day: Pick<Day, "id" | "practice">, eight: BoardMatch[]) {
  // The server can't know when the page is read, so it leaves the clock out.
  const now = useSyncExternalStore(everyTenSeconds, minute, () => 0);
  const { picks, revealed: days, problem } = useTakes();
  const revealed = days.includes(day.id);
  const state = (match: BoardMatch) => stateOf(match, { now, revealed });
  /** Matches that still need a pick. */
  const left = eight.filter((m) => state(m) === "open" && !picks[m.id]).length;
  return { picks, problem, state, left, revealed, share: left || revealed ? null : shareOf(day, eight, picks) };
}
