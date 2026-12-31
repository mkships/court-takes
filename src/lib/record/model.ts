import { chanceOf, counts, modelPick, otherSide } from "@/lib/scoring";
import type { Outcome, Side, Tour } from "@/lib/types";

/** One locked prediction and how it turned out. `outcome` is null when the match was called off. */
export interface Take {
  id: string;
  tour: Tour;
  /** The UTC day the match started. */
  day: string;
  event: string;
  round: string;
  a: string;
  b: string;
  chanceA: number;
  outcome: Outcome | null;
}

export type TourChoice = Tour | "Both";
export const TOUR_CHOICES: TourChoice[] = ["Both", "ATP", "WTA"];

/** True for a hit, false for a miss, null for a void match, which counts for neither. */
export const isHit = (t: Take): boolean | null => (t.outcome && counts(t.outcome) ? t.outcome.winner === modelPick(t) : null);

export const favouriteOf = (t: Take) => {
  const side = modelPick(t);
  return { side, name: t[side], other: t[otherSide(side)], chance: chanceOf(t, side) };
};

export interface Bucket {
  label: string;
  right: number;
  of: number;
  /** The average chance the model gave these favourites. Null while the bucket is empty. */
  said: number | null;
}

export interface Miss {
  id: string;
  winner: string;
  loser: string;
  /** The model's chance for the player who won. */
  chance: number;
  day: string;
  tour: Tour;
  round: string;
}

export interface Stats {
  right: number;
  of: number;
  voids: number;
  /** The average chance the model gave its favourites: the share it expected to get right. */
  expected: number | null;
  buckets: Bucket[];
  worst: Miss[];
  firstDay: string | null;
}

const BUCKETS = [
  { from: 50, label: "50 to 59%" },
  { from: 60, label: "60 to 69%" },
  { from: 70, label: "70 to 79%" },
  { from: 80, label: "80 to 89%" },
  { from: 90, label: "90% and up" },
];

const average = (sum: number, n: number) => (n ? Math.round(sum / n) : null);

export function statsOf(takes: Take[]): Stats {
  const sums = BUCKETS.map((b) => ({ label: b.label, right: 0, of: 0, chances: 0 }));
  const misses: Miss[] = [];
  let voids = 0;
  let firstDay: string | null = null;
  for (const t of takes) {
    if (!firstDay || t.day < firstDay) firstDay = t.day;
    const hit = isHit(t);
    if (hit === null) {
      voids++;
      continue;
    }
    const { chance, name, other } = favouriteOf(t);
    const bucket = sums[Math.min(4, Math.floor(chance / 10) - 5)];
    bucket.of++;
    bucket.chances += chance;
    if (hit) bucket.right++;
    else misses.push({ id: t.id, winner: other, loser: name, chance: 100 - chance, day: t.day, tour: t.tour, round: t.round });
  }
  const total = sums.reduce((n, b) => ({ right: n.right + b.right, of: n.of + b.of, chances: n.chances + b.chances }), { right: 0, of: 0, chances: 0 });
  return {
    right: total.right,
    of: total.of,
    voids,
    expected: average(total.chances, total.of),
    buckets: sums.map((b) => ({ label: b.label, right: b.right, of: b.of, said: average(b.chances, b.of) })),
    worst: misses.sort((x, y) => x.chance - y.chance || y.day.localeCompare(x.day)).slice(0, 3),
    firstDay,
  };
}

export interface TakeDay {
  day: string;
  takes: Take[];
}

/** Newest day first. Within a day, the surest predictions first. */
export function byDay(takes: Take[]): TakeDay[] {
  const days = new Map<string, Take[]>();
  for (const t of takes) days.set(t.day, [...(days.get(t.day) ?? []), t]);
  return [...days]
    .sort(([x], [y]) => y.localeCompare(x))
    .map(([day, list]) => ({ day, takes: list.sort((x, y) => favouriteOf(y).chance - favouriteOf(x).chance || x.id.localeCompare(y.id)) }));
}

export const percent = (part: number, whole: number) => (whole ? Math.round((100 * part) / whole) : null);

export const winnerSide = (t: Take): Side | null => t.outcome?.winner ?? null;
