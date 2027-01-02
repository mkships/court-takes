import { winChance, type PlayerRatings } from "../elo.ts";
import { bestOfIn, QUALIFIER, titleChances, type Slot } from "../titles/chances.ts";
import { blank, fill, type Calls, type PlaceBeats } from "./bracket.ts";
import type { FanDraw } from "./types.ts";

/** The blend of overall and surface rating is done already, so every part of it is the same number. */
const flat = (elo: number): PlayerRatings => {
  const r = { elo, matches: 0 };
  return { overall: r, hard: r, clay: r, grass: r };
};

export const slotsOf = (draw: FanDraw): Slot[] => draw.places.map((p) => (typeof p === "string" ? p : { player: p.id }));

/** `winChance` between two places. */
export function beatsIn(draw: FanDraw): PlaceBeats {
  const ratings = draw.places.map((p) => flat(typeof p === "string" ? QUALIFIER : p.rating));
  const event = { tour: draw.tour, surface: draw.surface, bestOf: bestOfIn(draw.tour, draw.slam) };
  return (a, b) => winChance(ratings[a], ratings[b], event);
}

/** CourtTake's own draw: the favourite in every match. */
export const modelDraw = (draw: FanDraw): Calls => fill(blank(slotsOf(draw)), beatsIn(draw));

/**
 * The chance of each place winning round r, from 0 to 1, as the draw came out. Every place gets a name of its own here,
 * so this also works for a qualifier who isn't known yet.
 */
export function reachOf(draw: FanDraw): number[][] {
  const beats = beatsIn(draw);
  const slots: Slot[] = draw.places.map((p, i) => (p === "bye" ? "bye" : { player: String(i) }));
  const reach: number[][] = draw.places.map(() => []);
  for (const c of titleChances(slots, [], (a, b) => beats(Number(a), Number(b)))) reach[Number(c.player)] = c.reach.slice(1);
  return reach;
}
