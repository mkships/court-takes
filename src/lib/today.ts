import "server-only";
import practice from "@/data/practice-day.json";
import type { BoardMatch, Day } from "./types";

/** The day the site shows. A practice day stands in until the live schedule is connected. */
export async function getToday(): Promise<Day> {
  return practice as unknown as Day;
}

export const eightOf = (day: Day): BoardMatch[] => day.eight.map((id) => day.matches.find((m) => m.id === id)!);
