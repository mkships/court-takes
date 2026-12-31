import type { PlayerRatings } from "./elo.ts";
import type { Surface, Tour } from "./types.ts";

/** The rows in src/data, which `npm run ratings` writes and `npm run db:load` puts in the database. */

export interface PlayerRow {
  id: string;
  tour: Tour;
  name: string;
  short: string;
  country: string | null;
  bornOn: string | null;
}

/** A player's ratings today. `lastPlayed` is the first day of their last tournament. */
export interface RatingRow extends PlayerRatings {
  playerId: string;
  lastPlayed: string;
  /** Their ranking at that tournament. */
  rank: number | null;
}

/**
 * A player at one point in their career. A `season` holds the year-end ratings. The
 * `peak` is the best 52 weeks: the window with the highest average overall rating.
 * All four numbers are averages over that window. Both need 20 matches.
 */
export interface EraRow {
  /** Such as `atp-103819-peak` or `atp-103819-2017`. */
  id: string;
  playerId: string;
  kind: "peak" | "season";
  season: number | null;
  startsOn: string;
  endsOn: string;
  wins: number;
  losses: number;
  overall: number;
  hard: number;
  clay: number;
  grass: number;
}

/** The share of service points the server won. It can shape a score, never a win chance. */
export interface ServeShare {
  tour: Tour;
  surface: Surface;
  won: number;
  points: number;
  from: number;
  to: number;
}
