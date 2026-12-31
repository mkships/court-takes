import "server-only";
import { isDay, isOver, PRACTICE, PRACTICE_RESULTS, practiceDay, type EightDay } from "@/lib/recap/day";
import { loadFanTakes } from "@/lib/recap/picks";
import { loadDay } from "@/lib/recap/read";
import { getToday } from "@/lib/today";
import { UPSET } from "./code";
import { cardFor, type CardData } from "./data";

export async function loadCard(day: string, code: string): Promise<{ card: CardData; final: boolean } | null> {
  const found = await loadShared(day);
  if (!found) return null;
  const card = cardFor(found, code, code === UPSET ? await loadFanTakes(found.matches.map((m) => m.id)) : {});
  return card && { card, final: isOver(found) };
}

async function loadShared(day: string): Promise<EightDay | null> {
  if (day === PRACTICE || day === PRACTICE_RESULTS) {
    const today = await getToday();
    return today.practice ? practiceDay(today, day === PRACTICE_RESULTS) : null;
  }
  return isDay(day) ? loadDay(day) : null;
}
