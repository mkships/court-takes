import previews from "@/data/practice-previews.json";
import round from "@/data/practice-round.json";
import practiceDay from "@/data/practice-day.json";
import type { SetScore } from "@/db/schema";
import type { MatchStats } from "@/lib/preview/facts";
import { numbersOf, shiftDay, type Board, type BoardRow } from "../matches/board";
import type { Status } from "../matches/types";
import type { BoardMatch, MatchPlayer, Side, Surface, Tour } from "../types";

/** A finished match of the round before the practice day. The script starts with ids, then puts the players in. */
export interface PracticeRow {
  id: string;
  tour: Tour;
  a: MatchPlayer | string;
  b: MatchPlayer | string;
  chanceA: number;
  winner: Side;
  status: Status;
  sets: SetScore[];
}

/**
 * The match board of a test version, which has no database: round 2 of the practice draw yesterday and the
 * practice day's round today. The results of today stay secret. The archive has no start times, so these are made up.
 */
export function practiceBoard(at: Date): { board: Board; now: string } {
  const today = at.toISOString().slice(0, 10);
  // 05:00 to 14:00 UTC is one and the same day from New York to Tokyo.
  const time = (day: string, i: number, of: number) => new Date(Date.parse(`${day}T05:00:00Z`) + Math.floor((i / of) * 18) * 30 * 60_000).toISOString();
  const event = { id: "practice", name: practiceDay.event.name, country: "AUS", level: "slam" as const, surface: practiceDay.event.surface as Surface };
  const base = { event, why: null, preview: false };
  const before = (round as unknown as (PracticeRow & { a: MatchPlayer; b: MatchPlayer })[]).map(
    (m, i, all): BoardRow => ({ ...base, ...m, round: "Round 2", startsAt: time(shiftDay(today, -1), i % (all.length / 2), all.length / 2) }),
  );
  const stats = new Map((previews as unknown as { stats: MatchStats }[]).map((p) => [p.stats.matchId, p.stats]));
  const next = (practiceDay.matches as unknown as BoardMatch[]).map(
    (m, i, all): BoardRow => ({
      ...base, id: m.id, tour: m.tour, round: m.round, a: m.a, b: m.b, chanceA: m.chanceA, why: m.why, preview: true,
      startsAt: time(today, i, all.length), status: "scheduled", winner: null, sets: [],
      eight: practiceDay.eight.includes(m.id),
      numbers: stats.has(m.id) ? numbersOf(stats.get(m.id)!) : undefined,
    }),
  );
  return { board: { rows: [...before, ...next], updatedAt: null }, now: `${today}T04:30:00.000Z` };
}
