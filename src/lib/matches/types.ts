import type { SetScore } from "@/db/schema";
import type { Side, Surface, Tour } from "@/lib/types";

/** A match as the fetching code handles it. Pages read `BoardRow` instead. See docs/match-data.md. */
export type Level = "slam" | "finals" | "masters" | "team" | "tour";
export type Status = "scheduled" | "in_progress" | "finished" | "retired" | "defaulted" | "walkover" | "cancelled";

export interface FetchedPlayer {
  /** The Tennis API's id when just read, and our own id once the store has resolved it. */
  id: string;
  name: string;
  country: string | null;
  seed: number | null;
}

export interface FetchedMatch {
  /** tour-tournamentId-roundId-lowerPlayerId-higherPlayerId, all the API's numbers. Stable from schedule to result. */
  id: string;
  tour: Tour;
  /** `sourceName` is the API's full name, which its draw address needs. */
  tournament: { id: string; name: string; sourceName: string; country: string | null; level: Level; surface: Surface; startsOn: string };
  round: string;
  bestOf: 3 | 5;
  startsAt: string | null;
  a: FetchedPlayer;
  b: FetchedPlayer;
  status: Status;
  winner: Side | null;
  sets: SetScore[];
  updatedAt: string;
  /** In a day's Daily Takes. Set only on matches read from the database. */
  eight?: boolean;
}

/** What a look-up of one match adds to it. */
export type FetchedScore = Pick<FetchedMatch, "a" | "b" | "status" | "winner" | "sets" | "updatedAt">;

/** Ended, with or without a winner. */
export const isDone = (m: { status: Status }) => m.status !== "scheduled" && m.status !== "in_progress";
