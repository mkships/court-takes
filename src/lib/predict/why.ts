import type { PlayerRatings } from "@/lib/elo";
import type { Surface } from "@/lib/types";

interface Rated {
  short: string;
  ratings: PlayerRatings;
  /** World ranking at their last tournament. */
  rank: number | null;
}

/** A rating gap this much wider on one surface than overall is worth a sentence. */
const SURFACE_GAP = 60;

const on = (surface: Surface) => (surface === "hard" ? "hard courts" : surface);

/**
 * One true sentence about a prediction, from the ratings and rankings it was made with. It is
 * stored with the prediction and never changed. `used` counts the kinds already written, so a
 * day's matches don't all say the same thing.
 */
export function whyOf({ a, b, chanceA, surface }: { a: Rated; b: Rated; chanceA: number; surface: Surface }, used = new Map<string, number>()): string {
  const [fav, dog, chance] = chanceA >= 50 ? [a, b, chanceA] : [b, a, 100 - chanceA];
  const options: { kind: string; weight: number; text: string }[] = [];
  const add = (kind: string, weight: number, text: string) => options.push({ kind, weight: weight - (used.get(kind) ?? 0) * 1.5, text });

  // Rounding makes 50 of a chance just under it, so the gap itself says who is ahead.
  const gap = (k: "overall" | Surface) => fav.ratings[k].elo - dog.ratings[k].elo;
  const [overall, here] = [gap("overall"), gap(surface)];
  const level = chance <= 51;

  if (fav.rank && dog.rank && fav.rank > dog.rank + 2)
    add("ranking", 7, `${fav.short} is ranked ${fav.rank} to ${dog.short}’s ${dog.rank}, ${level ? "yet their ratings are about level" : "but has the better rating"}.`);
  if (!level) {
    if (overall > 0 && here - overall > SURFACE_GAP) add("surface", 5, `${fav.short}’s lead is bigger on ${on(surface)} than overall.`);
    if (here > 0 && overall - here > SURFACE_GAP) add("surface", 5, `${dog.short} is closer on ${on(surface)} than overall.`);
    if (overall <= 0) add("split", 6, `${dog.short} rates higher overall, but ${fav.short} is better on ${on(surface)}.`);
    if (here <= 0) add("split", 6, `${dog.short} rates higher on ${on(surface)}, but ${fav.short} is better overall.`);
  }
  if (chance <= 54) add("close", 4, "Almost level on rating, so this could go either way.");
  else if (overall > 0 && here > 0) add("gap", chance >= 80 ? 5 : 2, `${fav.short} ${chance >= 80 ? "rates far higher" : "has the better rating"} on ${on(surface)} and overall.`);

  const best = options.sort((x, y) => y.weight - x.weight)[0];
  used.set(best.kind, (used.get(best.kind) ?? 0) + 1);
  return best.text;
}
