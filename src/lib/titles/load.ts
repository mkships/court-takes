import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import practice from "@/data/practice-titles.json";
import { MATCHES_TAG } from "@/lib/matches/read";
import type { Level } from "@/lib/matches/types";
import { roundsIn } from "./chances";
import { readTitles } from "./store";
import { drawView, type TitleEvent } from "./view";

const LEVELS: Level[] = ["slam", "finals", "masters", "team", "tour"];

/** Most important first. ATP and WTA draws of one tournament are one event. */
export async function loadTitles(): Promise<TitleEvent[]> {
  "use cache";
  cacheTag(MATCHES_TAG);
  cacheLife("minutes");
  const events = new Map<string, TitleEvent & { level: number; over: boolean; startsOn: string }>();
  for (const { tournament: t, slots, names, start, started, chances, exits } of await readTitles()) {
    const key = `${t.name.toLowerCase().replace(/[^\p{L}\d]+/gu, "-")}-${t.surface}`;
    const draw = drawView({
      tour: t.tour, rounds: roundsIn(slots), chances, exits, players: names, unknown: slots.filter((s) => s === "unknown").length,
      start: started ? start : undefined,
    });
    const event = events.get(key) ?? { key, name: t.name, surface: t.surface, draws: [], level: LEVELS.indexOf(t.level), over: true, startsOn: t.startsOn };
    event.draws.push(draw);
    event.level = Math.min(event.level, LEVELS.indexOf(t.level));
    event.over &&= draw.round === null;
    events.set(key, event);
  }
  return [...events.values()]
    .sort((x, y) => Number(x.over) - Number(y.over) || x.level - y.level || y.startsOn.localeCompare(x.startsOn) || x.name.localeCompare(y.name))
    .map(({ key, name, surface, draws }) => ({ key, name, surface, draws: draws.sort((x, y) => x.tour.localeCompare(y.tour)) }));
}

/** A past draw as it stood before round 3. It never shows what happened next. */
export const practiceTitles = practice as unknown as TitleEvent;
