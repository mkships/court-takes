/** Shapes shared by every feature. Change these with care: other pages read them. */

import type { AiReason } from "./takes/reasons.ts";

export type Tour = "ATP" | "WTA";
export type Surface = "hard" | "clay" | "grass";
export type BestOf = 3 | 5;
/** Which of a match's two players: `a` is listed first. */
export type Side = "a" | "b";
/** What a fan can do with a match: pick it, wait for it, or read the result. `locked` means it could have started. */
export type MatchState = "open" | "locked" | "playing" | "over";

export interface MatchPlayer {
  /** Our own id: tour and Sackmann number, such as `wta-216347`, or `atp-tml-D0Q0` for someone not in his list. */
  id: string;
  /** Full name with accents, such as "Iga Świątek". */
  name: string;
  /** What a match row shows, such as "Świątek". */
  short: string;
  /** Three-letter country code. Left out for players who compete as neutrals. */
  country?: string;
  seed?: number;
}

/** How a finished match ended. */
export type Outcome =
  | { kind: "completed"; winner: Side; score: string }
  | { kind: "retired"; winner: Side; score: string; setsCompleted: number }
  | { kind: "walkover"; winner: Side };

export interface BoardMatch {
  id: string;
  tour: Tour;
  round: string;
  bestOf: BestOf;
  a: MatchPlayer;
  b: MatchPlayer;
  /** The model's chance for `a`, as a whole per cent from 1 to 99. `b` gets the rest. */
  chanceA: number;
  /** One plain sentence, written only from stored numbers. */
  why: string;
  /** What `why` rests on, to set beside a fan's own reason. Empty is the ratings alone. Missing where no page asks for it. */
  says?: AiReason[];
  /** World rankings before the match. Missing for unranked players. */
  rankA?: number;
  rankB?: number;
  /** How often each had beaten the other before the match. Missing while past results are still loading. */
  winsA?: number;
  winsB?: number;
  /** UTC. Missing while the time is unknown. */
  startsAt?: string;
  outcome?: Outcome;
  /** Its tournament and court. Missing on a practice day, where every match shares the day's. */
  event?: string;
  surface?: Surface;
  /** Set on a match of a real day: its picks are saved and count. Without it they stay in the browser. */
  real?: boolean;
  /** Set on a real match once its preview is written. Every practice match has one. */
  preview?: boolean;
  /** Its place in the Daily Takes. A real day can have gaps, after a match was called off. */
  position?: number;
  /** Under way when the scores were last updated. */
  inPlay?: boolean;
}

export interface Event {
  name: string;
  city: string;
  surface: Surface;
  round: string;
}

/** Everything the Today page needs for one day. */
export interface Day {
  /** The date of a real day, as YYYY-MM-DD. */
  id: string;
  /** A past round, played for fun. Its picks stay in the browser and never count. */
  practice?: boolean;
  event: Event;
  season: number;
  /** Match ids, best first. The first is match of the day. */
  eight: string[];
  matches: BoardMatch[];
  /** When a score last changed. UTC. Missing until a match has started. */
  updatedAt?: string;
}
