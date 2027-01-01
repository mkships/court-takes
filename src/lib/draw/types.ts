import type { Surface, Tour, MatchPlayer } from "../types.ts";

/** One named place in a draw. `rating` is the player's rating on this surface as the tournament began. */
export interface DrawPlayer extends MatchPlayer {
  rating: number;
}

/** A place is a player, a bye, or a qualifier who isn't known yet. */
export type DrawPlace = DrawPlayer | "bye" | "unknown";

export interface FanDraw {
  tour: Tour;
  slam: boolean;
  surface: Surface;
  places: DrawPlace[];
  /** Who won each match, as a place in the draw. Null for a match still to come. */
  results: (number | null)[];
}

export interface FanDrawEvent {
  /** Its place in a shared link. */
  key: string;
  name: string;
  surface: Surface;
  /** A past tournament, to try the game with. Nothing in it counts. */
  practice: boolean;
  draws: FanDraw[];
}
