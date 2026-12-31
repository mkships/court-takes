import type { BoardGroup, BoardRow } from "@/lib/matches/board";
import { isDone } from "@/lib/matches/types";
import type { MatchPlayer, Side } from "@/lib/types";

const HOUR = 3_600_000;
/** A match this long past its start without a score was probably moved, so it isn't what comes next. */
const STALE = 6 * HOUR;

/** Which side a player is on, if they are in the match. */
export const sideOf = (row: { a: { id: string }; b: { id: string } }, id: string): Side | undefined => (row.a.id === id ? "a" : row.b.id === id ? "b" : undefined);

const time = (row: BoardRow) => (row.startsAt ? Date.parse(row.startsAt) : Infinity);
const order = (row: BoardRow) => (row.status === "in_progress" ? 0 : isDone(row) ? 2 : 1);
const byTurn = (x: BoardRow, y: BoardRow) => order(x) - order(y) || (time(x) === time(y) ? x.id.localeCompare(y.id) : time(x) - time(y));

const isAhead = (row: BoardRow, now: number) => row.status === "in_progress" || (row.status === "scheduled" && time(row) > now - STALE);

/** The match a player is in, or their next one. */
export const nextOf = (rows: BoardRow[], id: string, now: number) => rows.filter((row) => sideOf(row, id) && isAhead(row, now)).sort(byTurn)[0];

/** Their newest match with a winner. */
export const lastOf = (rows: BoardRow[], id: string) => rows.filter((row) => sideOf(row, id) && row.winner && row.startsAt).sort((x, y) => time(y) - time(x))[0];

/** Followed players' matches under way or starting within a day, each match once. */
export function soon(rows: BoardRow[], ids: string[], now: number): { row: BoardRow; player: MatchPlayer; opponent: MatchPlayer }[] {
  return rows
    .filter((row) => isAhead(row, now) && (row.status === "in_progress" || time(row) < now + 24 * HOUR))
    .sort(byTurn)
    .flatMap((row) => {
      const side = ids.includes(row.a.id) ? "a" : ids.includes(row.b.id) ? "b" : undefined;
      return side ? [{ row, player: row[side], opponent: row[side === "a" ? "b" : "a"] }] : [];
    });
}

/** Takes the followed players' matches out of a day's events, so they can stand first. */
export function takeOut(groups: BoardGroup[], ids: string[]): { mine: BoardRow[]; groups: BoardGroup[] } {
  const followed = (row: BoardRow) => ids.some((id) => sideOf(row, id));
  return {
    mine: groups.flatMap((g) => g.rows.filter(followed)).sort(byTurn),
    groups: groups.map((g) => ({ ...g, rows: g.rows.filter((row) => !followed(row)) })).filter((g) => g.rows.length > 0),
  };
}
