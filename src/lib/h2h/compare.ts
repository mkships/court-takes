// What a head-to-head page counts and says about two players' meetings.

import { onCourts, type Line } from "../players/lines.ts";
import { decided, matchesIn, played, setsOf, SURFACES, tally, type Result, type Tally } from "../players/results.ts";
import type { Side, Surface } from "../types.ts";

export interface Split {
  label: string;
  a: number;
  b: number;
}

type Two = Record<Side, { id: string; short: string }>;

const NAMES: Record<Surface, string> = { hard: "Hard courts", clay: "Clay", grass: "Grass" };

/** Where the wins came from. A row appears once they have met there. */
export function splits(meetings: Result[], a: string): Split[] {
  const list = played(meetings);
  const row = (label: string, some: Result[]): Split => {
    const t = tally(some, a);
    return { label, a: t.won, b: t.lost };
  };
  let [setsA, setsB, tiebreaksA, tiebreaksB] = [0, 0, 0, 0];
  for (const m of list) {
    for (const set of setsOf(m.score)) {
      if (!set.over) continue;
      const toA = set.won === (m.winner === a);
      if (toA) setsA++;
      else setsB++;
      if (set.tiebreak && toA) tiebreaksA++;
      else if (set.tiebreak) tiebreaksB++;
    }
  }
  return [
    ...SURFACES.map((s) => row(NAMES[s], list.filter((m) => m.surface === s))),
    row("Carpet or unknown", list.filter((m) => !m.surface)),
    row("Grand slams", list.filter((m) => m.level === "slam")),
    row("Finals", list.filter((m) => m.round === "F")),
    row("Deciding sets", list.filter((m) => decided(m.score))),
    { label: "Tiebreaks", a: tiebreaksA, b: tiebreaksB },
    { label: "Sets", a: setsA, b: setsB },
  ].filter((s) => s.a + s.b > 0);
}

const lead = ({ won, lost }: Tally): Side | null => (won === lost ? null : won > lost ? "a" : "b");
const line = (t: Tally, side: Side) => (side === "a" ? `${t.won}–${t.lost}` : `${t.lost}–${t.won}`);
const COUNT = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const word = (n: number) => COUNT[n] ?? String(n);

/** A chance closer to 50 than this is no claim. */
const CLEAR = 3;

/**
 * The talking points, strongest first. `chance` is the model's per cent for `a` on each
 * surface, or null when one of the two has stopped playing. `meetings` are newest first.
 */
export function meetingLines(two: Two, meetings: Result[], chance: Record<Surface, number> | null): Line[] {
  const list = played(meetings);
  const lines: Line[] = [];
  const name = (side: Side) => two[side].short;
  const other = (side: Side): Side => (side === "a" ? "b" : "a");
  const total = tally(list, two.a.id);
  const ahead = lead(total);

  if (chance) {
    const all = SURFACES.map((s) => ({ s, a: chance[s] }));
    const picks = new Set(all.map(({ a }) => (Math.abs(a - 50) < CLEAR ? null : a > 50 ? "a" : "b")));
    const [pick] = picks;
    if (ahead && picks.size === 1 && pick && pick !== ahead) {
      const low = Math.min(...all.map(({ a }) => (pick === "a" ? a : 100 - a)));
      lines.push({
        claim: `History says ${name(ahead)}. The model says ${name(pick)}.`,
        proof: `${name(ahead)} leads ${line(total, ahead)}, but the model gives ${name(pick)} at least ${low}% on every surface.`,
      });
    } else if (picks.has("a") && picks.has("b")) {
      const best = [...all].sort((x, y) => y.a - x.a);
      const [first, last] = [best[0]!, best.at(-1)!];
      lines.push({ claim: "The court picks the favourite.", proof: `The model gives ${name("a")} ${first.a}% on ${onCourts(first.s)} and ${name("b")} ${100 - last.a}% on ${onCourts(last.s)}.` });
    }
  }

  const bySurface = SURFACES.map((s) => ({ s, t: tally(list.filter((m) => m.surface === s), two.a.id) })).filter(({ t }) => matchesIn(t) >= 3);
  if (ahead) {
    // One surface that carries the lead: without it, the other player is ahead or level.
    for (const { s, t } of bySurface) {
      const rest = { won: total.won - t.won, lost: total.lost - t.lost };
      if (lead(t) === ahead && matchesIn(rest) >= 3 && lead(rest) !== ahead) {
        const surface = onCourts(s);
        lines.push({
          claim: `Take away ${surface} and it’s ${lead(rest) ? `${name(other(ahead))} who leads` : "dead level"}.`,
          proof: `${name(ahead)} leads ${line(t, ahead)} on ${surface}. Everywhere else, ${lead(rest) ? `${name(other(ahead))} leads ${line(rest, other(ahead))}` : `it is ${line(rest, "a")}`}.`,
        });
        break;
      }
    }
    if (total.won === 0 || total.lost === 0) {
      if (matchesIn(total) >= 3) lines.push({ claim: `${name(other(ahead))} is still looking for a first win.`, proof: `${name(ahead)} has won all ${word(matchesIn(total))} of their meetings.` });
    }
  }

  const winner = list[0]?.winner;
  let run = 0;
  while (winner && list[run]?.winner === winner) run++;
  if (run >= 3 && run < list.length) {
    const side: Side = winner === two.a.id ? "a" : "b";
    lines.push({ claim: `${name(side)} has the momentum.`, proof: `Won the last ${word(run)} of their meetings, since ${list[run - 1]!.season}.` });
  }

  const deciders = tally(list.filter((m) => decided(m.score)), two.a.id);
  if (matchesIn(deciders) >= 3 && Math.min(deciders.won, deciders.lost) / matchesIn(deciders) <= 0.3) {
    const side = lead(deciders)!;
    lines.push({ claim: `When it goes the distance, it goes to ${name(side)}.`, proof: `Won ${Math.max(deciders.won, deciders.lost)} of the ${matchesIn(deciders)} meetings that reached a deciding set.` });
  }
  return lines.slice(0, 3);
}
