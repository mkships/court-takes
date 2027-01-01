import type { Picks } from "@/lib/recap/day";
import type { Side } from "@/lib/types";

/**
 * A shared link holds only the picks, one letter for each place in the Daily Takes:
 * "ab-abbab", with a dash where there is no pick. Names, chances and results are always
 * looked up, so a link can't change those. It is still the fan's own word, not proof.
 */
export function encodePicks(day: { matches: { id: string; position: number }[] }, picks: Picks): string {
  const places = Math.max(0, ...day.matches.map((m) => m.position));
  return Array.from({ length: places }, (_, i) => {
    const match = day.matches.find((m) => m.position === i + 1);
    return (match && picks[match.id]) || "-";
  }).join("");
}

export function decodePicks(day: { matches: { id: string; position: number }[] }, code: string): Picks | null {
  if (!/^[ab-]{1,16}$/.test(code)) return null;
  const picks: Picks = {};
  for (const m of day.matches) {
    const letter = code[m.position - 1];
    if (letter === "a" || letter === "b") picks[m.id] = letter satisfies Side;
  }
  return Object.keys(picks).length ? picks : null;
}

/** The code that shares the upset of the day instead of a fan's picks. */
export const UPSET = "upset";

export const sharePath = (day: string, code: string) => `/share/${day}/${code}`;
export const imagePath = (day: string, code: string, size: "wide" | "tall") => `${sharePath(day, code)}/${size}.jpg`;
