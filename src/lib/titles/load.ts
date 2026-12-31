import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import practice from "@/data/practice-titles.json";
import { MATCHES_TAG } from "@/lib/matches/read";
import type { Level } from "@/lib/matches/types";
import { roundsIn } from "./chances";
import { readTitles } from "./store";
import { drawView, titleKey, type TitleEvent } from "./view";

const LEVELS: Level[] = ["slam", "finals", "masters", "team", "tour"];

/** Most important first. ATP and WTA draws of one tournament are one event. */
export async function loadTitles(): Promise<TitleEvent[]> {
  "use cache";
  cacheTag(MATCHES_TAG);
  cacheLife("minutes");
  const events = new Map<string, TitleEvent & { level: number; over: boolean; startsOn: string }>();
  for (const { tournament: t, slots, names, start, started, chances, exits } of await readTitles()) {
    const key = titleKey(t.name, t.surface);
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

/** A past draw before round 3, then before its first match. It never shows what happened next. */
export const practiceTitles = practice as unknown as TitleEvent[];

/** The biggest tournament that still has a title to win, for a link to its chances. On a practice day, the practice draw. */
export async function titlesInPlay(practiceDay = false): Promise<{ key: string; name: string } | undefined> {
  if (practiceDay) return practiceTitles[0];
  if (!process.env.DATABASE_URL) return undefined;
  const event = (await loadTitles()).find((e) => e.draws.some((d) => d.round !== null));
  return event && { key: event.key, name: event.name };
}
