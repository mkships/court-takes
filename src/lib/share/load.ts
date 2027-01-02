import "server-only";
import { isDay, isOver, PRACTICE, PRACTICE_RESULTS, practiceDay, type EightDay } from "@/lib/recap/day";
import { loadFanTakes } from "@/lib/recap/picks";
import { loadDay } from "@/lib/recap/read";
import { drawCard } from "@/lib/draw/card";
import { practiceDraw } from "@/lib/draw/load";
import { fromShareDay } from "@/lib/draw/share";
import { PRACTICE_DAY } from "@/lib/today";
import { UPSET } from "./code";
import { cardFor, type CardData } from "./data";

export async function loadCard(day: string, code: string): Promise<{ card: CardData; final: boolean } | null> {
  const whole = fromShareDay(day);
  if (whole) {
    const draw = whole.event === practiceDraw.key && practiceDraw.draws.find((d) => d.tour === whole.tour);
    const card = draw ? drawCard(practiceDraw, draw, code) : null;
    return card && { card, final: false };
  }
  const found = await loadShared(day);
  if (!found) return null;
  // Practice picks are never saved, so a practice day has no Fan Takes to ask the database for.
  const fans = code === UPSET && !found.practice ? await loadFanTakes(found.matches.map((m) => m.id)) : {};
  const card = cardFor(found, code, fans);
  return card && { card, final: isOver(found) };
}

async function loadShared(day: string): Promise<EightDay | null> {
  if (day === PRACTICE || day === PRACTICE_RESULTS) return practiceDay(PRACTICE_DAY, day === PRACTICE_RESULTS);
  return isDay(day) ? loadDay(day) : null;
}
