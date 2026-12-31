import { newRatings, winChance, type PlayerRatings } from "../elo.ts";
import type { Surface, Tour } from "../types.ts";
import { bestOfIn, likelyExits, QUALIFIER, titleChances, type Beats, type DrawMatch, type Slot } from "./chances.ts";

export interface DrawEvent {
  tour: Tour;
  surface: Surface;
  slam: boolean;
}

const at = (elo: number) => ({ elo, matches: 0 });
const qualifier: PlayerRatings = { overall: at(QUALIFIER), hard: at(QUALIFIER), clay: at(QUALIFIER), grass: at(QUALIFIER) };

/** `winChance` for this event. Someone without a rating starts where the model starts everyone. */
export function beatsIn({ tour, surface, slam }: DrawEvent, ratings: Map<string, PlayerRatings>): Beats {
  const of = (id: string | null) => (id === null ? qualifier : (ratings.get(id) ?? newRatings()));
  const known = new Map<string, number>();
  return (a, b) => {
    const key = `${a}|${b}`;
    let chance = known.get(key);
    if (chance === undefined) known.set(key, (chance = winChance(of(a), of(b), { tour, surface, bestOf: bestOfIn(tour, slam) })));
    return chance;
  };
}

export function rateDraw(event: DrawEvent, slots: Slot[], matches: DrawMatch[], ratings: Map<string, PlayerRatings>) {
  const beats = beatsIn(event, ratings);
  const chances = titleChances(slots, matches, beats);
  return { chances, exits: likelyExits(slots, chances, beats) };
}
