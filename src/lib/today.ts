import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import practice from "@/data/practice-day.json";
import { MATCHES_TAG } from "./matches/read";
import { dayToShow } from "./predict/days";
import { addDays, type EightDay } from "./recap/day";
import { loadDays, loadOthers } from "./recap/read";
import type { BoardMatch, Day } from "./types";

/** A past round to pick for fun. Its share links and recap work on every day. */
export const PRACTICE_DAY = practice as unknown as Day;

/** The day the site shows: a real one, however short, or the practice day when there is none. */
export async function getToday(): Promise<Day> {
  "use cache";
  cacheTag(MATCHES_TAG);
  cacheLife("minutes");
  if (!process.env.DATABASE_URL) return PRACTICE_DAY;
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const day = dayToShow(await loadDays(addDays(today, -1), addDays(today, 1)), now);
  return day ? toDay(day, await loadOthers(day.day)) : PRACTICE_DAY;
}

const toDay = ({ day, event, matches, updatedAt }: EightDay, others: BoardMatch[]): Day => ({
  id: day,
  event,
  season: Number(day.slice(0, 4)),
  eight: matches.map((m) => m.id),
  matches: [...matches, ...others],
  updatedAt: updatedAt ?? undefined,
});

export const eightOf = (day: Day): BoardMatch[] => day.eight.map((id) => day.matches.find((m) => m.id === id)!);
