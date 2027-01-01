// Turns the stored stats for one match into short, numbered facts.
// The AI sees only these facts, and the check compares its text against them.

import { chanceOf, modelPick, otherSide } from "../scoring.ts";
import type { BestOf, MatchPlayer, Side, Surface, Tour } from "../types.ts";

export interface PreviewPlayer extends MatchPlayer {
  rank?: number;
  /** Results of the latest matches, newest first, up to ten. True is a win. */
  recent?: boolean[];
  /** Share of points won over the last 52 weeks on this match's surface, 0 to 100. */
  serve?: { pct: number; matches: number };
  return?: { pct: number; matches: number };
}

export interface Meeting {
  year: number;
  event: string;
  /** Missing where the source doesn't say, as for some team ties. */
  surface?: Surface;
  winner: Side;
  /** From the winner's side, such as "6–3 6–2". */
  score: string;
  retired?: boolean;
}

/** Everything a preview shows or says about one match. */
export interface MatchStats {
  matchId: string;
  tour: Tour;
  event: string;
  round: string;
  surface: Surface;
  bestOf: BestOf;
  /** UTC. Missing while the time is unknown. */
  startsAt?: string;
  /** The day it is played, YYYY-MM-DD, where that is known and the time is not. */
  day?: string;
  /** Date of the newest result behind these numbers, such as "2027-01-20". */
  statsTo: string;
  a: PreviewPlayer;
  b: PreviewPlayer;
  /** The model's chance for `a` on each surface, as whole per cents from `asPercent`. */
  chance: Record<Surface, number>;
  /** Newest first. */
  meetings: Meeting[];
}

export type Topic = "chance" | "surface" | "h2h" | "form" | "results" | "serve" | "return" | "rank" | "seed";

export interface Fact {
  id: string;
  topic: Topic;
  text: string;
  edge: Side | null; // who this fact favours; null means level or not a comparison
  big: boolean; // the gap is large enough for words like "far" or "clearly"
  // Each number the text may use, and whose number it is.
  nums: { v: string; of: Side | "both" }[];
}

// Below these a rate is noise, so it never becomes a fact.
const MIN_MATCHES = 10;
const MIN_RECENT = 5;
// Older than this, a run of results is not recent, so nobody gets to call it form.
const FRESH_DAYS = 21;
// Long enough for the off-season. The fact then says when the results are from.
const USABLE_DAYS = 75;
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const EDGE = { chance: 3, points: 2, form: 2 };
const BIG = { chance: 20, points: 6, form: 5 };

function gap(a: number, b: number, edge: number, big: number): { edge: Side | null; big: boolean } {
  const d = a - b;
  return { edge: Math.abs(d) < edge ? null : d > 0 ? "a" : "b", big: Math.abs(d) >= big };
}

export const favourite = (m: MatchStats): Side => modelPick({ chanceA: m.chance[m.surface] });
export const chanceHere = (m: MatchStats, side: Side) => chanceOf({ chanceA: m.chance[m.surface] }, side);
export { otherSide };
/** As a sentence says it: "on hard courts", "on clay". */
export const onSurface = (s: Surface) => (s === "hard" ? "hard courts" : s);

export const isFresh = (m: MatchStats, now?: number) => daysOld(m, now) <= FRESH_DAYS;

function daysOld(m: MatchStats, now?: number): number {
  // The clock is read only for a match with no date: a page can't read it while it is prerendered.
  const at = Date.parse(m.startsAt ?? m.day ?? "") || (now ?? Date.now());
  return (at - Date.parse(m.statsTo)) / 86_400_000;
}

export function buildFacts(m: MatchStats): Fact[] {
  const { a, b } = m;
  const A = a.short, B = b.short;
  const facts: Fact[] = [];

  const here = m.chance[m.surface];
  facts.push({
    id: "chance", topic: "chance",
    text: `The model gives ${A} ${here}% and ${B} ${100 - here}% in this match on ${onSurface(m.surface)}.`,
    ...gap(here, 100 - here, EDGE.chance, BIG.chance),
    nums: [{ v: `${here}%`, of: "a" }, { v: `${100 - here}%`, of: "b" }],
  });

  for (const s of ["hard", "clay", "grass"] as const) {
    if (s === m.surface) continue;
    const p = m.chance[s];
    facts.push({
      id: `chance_${s}`, topic: "surface",
      text: `On ${onSurface(s)} the model would give ${A} ${p}% and ${B} ${100 - p}%.`,
      ...gap(p, 100 - p, EDGE.chance, BIG.chance),
      nums: [{ v: `${p}%`, of: "a" }, { v: `${100 - p}%`, of: "b" }],
    });
  }

  if (m.meetings.length === 0) {
    facts.push({ id: "h2h", topic: "h2h", text: `${A} and ${B} have never met.`, edge: null, big: false, nums: [] });
  } else {
    const tally = (ms: Meeting[]) => {
      const w = ms.filter((x) => x.winner === "a").length;
      return { w, l: ms.length - w };
    };
    const h2h = (id: string, ms: Meeting[], where: string) => {
      const { w, l } = tally(ms);
      const lead: Side | null = w === l ? null : w > l ? "a" : "b";
      const text = lead === null
        ? `${A} and ${B} are level at ${w}–${l} in their meetings${where}.`
        : lead === "a"
          ? `${A} leads ${B} ${w}–${l} in their meetings${where}.`
          : `${B} leads ${A} ${l}–${w} in their meetings${where}.`;
      facts.push({
        id, topic: "h2h", text, edge: lead, big: Math.abs(w - l) >= 4,
        nums: [
          { v: `${w}–${l}`, of: lead === null ? "both" : "a" },
          { v: `${l}–${w}`, of: lead === null ? "both" : "b" },
          { v: `${w}`, of: "a" }, { v: `${l}`, of: "b" }, { v: `${w + l}`, of: "both" },
        ],
      });
    };
    h2h("h2h", m.meetings, "");
    const same = m.meetings.filter((x) => x.surface === m.surface);
    // One meeting on a court we don't know, and nothing can be said about the courts.
    if (m.meetings.some((x) => !x.surface)) {
      // No fact.
    } else if (same.length === m.meetings.length) {
      if (same.length > 1) {
        facts.push({ id: "h2h_surface", topic: "h2h", text: `All ${same.length} of their meetings were on ${onSurface(m.surface)}.`, edge: null, big: false, nums: [{ v: `${same.length}`, of: "both" }] });
      }
    } else if (same.length === 0) {
      facts.push({ id: "h2h_surface", topic: "h2h", text: `They have never met on ${onSurface(m.surface)}.`, edge: null, big: false, nums: [] });
    } else {
      h2h("h2h_surface", same, ` on ${onSurface(m.surface)}`);
    }
    const last = m.meetings[0]!;
    facts.push({
      id: "last_meeting", topic: "h2h",
      text: `${m[last.winner].short} won their latest meeting, at ${/Open|Cup|Finals|Olympics/.test(last.event) ? "the " : ""}${last.event} in ${last.year}${last.surface ? ` on ${onSurface(last.surface)}` : ""}, ${last.score}${last.retired ? " when the opponent retired" : ""}.`,
      edge: last.winner, big: false,
      nums: [
        { v: `${last.year}`, of: "both" },
        ...(last.score.match(/\d+–\d+/g) ?? []).map((v) => ({ v, of: last.winner })),
      ],
    });
  }

  const x = a.recent, y = b.recent;
  if (daysOld(m) <= USABLE_DAYS && x && y && x.length >= MIN_RECENT && y.length >= MIN_RECENT) {
    const won = x.filter(Boolean).length, wonB = y.filter(Boolean).length;
    const same = x.length === y.length;
    const fresh = isFresh(m);
    const upTo = fresh ? "" : `, up to ${MONTH.format(new Date(m.statsTo))}`;
    facts.push({
      id: fresh ? "form" : "last_results", topic: fresh ? "form" : "results",
      text: won >= wonB
        ? `${A} has won ${won} of the last ${x.length} matches and ${B} ${wonB} of the last ${y.length}${upTo}.`
        : `${B} has won ${wonB} of the last ${y.length} matches and ${A} ${won} of the last ${x.length}${upTo}.`,
      ...(same ? gap(won, wonB, EDGE.form, BIG.form) : { edge: null, big: false }),
      nums: [
        { v: `${won}`, of: "a" }, { v: `${wonB}`, of: "b" },
        { v: `${x.length}`, of: same ? "both" : "a" }, { v: `${y.length}`, of: same ? "both" : "b" },
        ...(fresh ? [] : [{ v: m.statsTo.slice(0, 4), of: "both" as const }]),
      ],
    });
  }

  for (const k of ["serve", "return"] as const) {
    const x = a[k], y = b[k];
    if (!x || !y || x.matches < MIN_MATCHES || y.matches < MIN_MATCHES) continue;
    const p = Math.round(x.pct), q = Math.round(y.pct);
    facts.push({
      id: k, topic: k,
      text: p >= q
        ? `${A} wins ${p}% of ${k} points on ${onSurface(m.surface)} and ${B} wins ${q}%, over the last 52 weeks.`
        : `${B} wins ${q}% of ${k} points on ${onSurface(m.surface)} and ${A} wins ${p}%, over the last 52 weeks.`,
      ...gap(p, q, EDGE.points, BIG.points),
      nums: [{ v: `${p}%`, of: "a" }, { v: `${q}%`, of: "b" }, { v: "52", of: "both" }],
    });
  }

  for (const k of ["rank", "seed"] as const) {
    for (const s of ["a", "b"] as const) {
      const n = m[s][k];
      if (n === undefined) continue;
      facts.push({
        id: `${k}_${s}`, topic: k,
        text: k === "rank" ? `${m[s].short} is ranked No. ${n} in the world.` : `${m[s].short} is the No. ${n} seed.`,
        edge: null, big: false, nums: [{ v: `${n}`, of: s }],
      });
    }
  }
  return facts;
}

