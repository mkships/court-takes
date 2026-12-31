// The talking points on a player's page. Each is a claim and the numbers behind it, and
// each appears only when the numbers are clear enough to back it.

import { place } from "../format.ts";
import type { Surface, Tour } from "../types.ts";
import { againstTop, inDeciders, matchesIn, SURFACES, tally, type Rates, type Result } from "./results.ts";

export interface Line {
  claim: string;
  proof: string;
}

export interface Standing {
  rating: number;
  matches: number;
  /** Where the rating stands among the tour's regulars. Null for someone who has hardly played in a year, whose rating is out of date. */
  place: number | null;
}

export type Standings = Record<"overall" | Surface, Standing>;

interface About {
  id: string;
  short: string;
  tour: Tour;
  rank: number | null;
  /** Null for a player who has stopped. */
  standings: Standings | null;
  results: Result[];
  rates: Rates;
  average: Rates | null;
  /** What `results` and `rates` cover: "over the last 52 weeks" or "across a career". */
  span: string;
}

const COURTS: Record<Surface, string> = { hard: "hard courts", clay: "clay", grass: "grass" };
export const onCourts = (s: Surface) => COURTS[s];
const start = (text: string) => text[0]!.toUpperCase() + text.slice(1);
/** "Swiatek’s" and "Williams’". */
export const owned = (name: string) => (name.endsWith("s") ? `${name}’` : `${name}’s`);
/** Fewer matches than this on a surface say too little about it. */
const ENOUGH = 10;
const MOST = 3;

export function playerLines({ id, short, tour, rank, standings, results, rates, average, span }: About): Line[] {
  const lines: Line[] = [];

  const ours = standings?.overall.place;
  if (ours && rank && rank <= 100) {
    const gap = rank - ours;
    if (Math.abs(gap) >= Math.max(5, Math.min(rank, ours) * 0.5))
      lines.push({
        claim: gap > 0 ? `${short} is better than the ranking says.` : `The ranking flatters ${short}.`,
        proof: `Ranked ${rank}, but ${place(ours)} on the ${tour} tour by our ratings.`,
      });
  }

  if (standings) {
    const known = SURFACES.flatMap((s) => (standings[s].matches >= ENOUGH && standings[s].place ? [{ s, at: standings[s].place }] : [])).sort((x, y) => x.at - y.at);
    if (known.length > 1) {
      const [{ s: best, at: high }, { s: worst, at: low }] = [known[0]!, known.at(-1)!];
      if (known.length === 3 && low <= 5) lines.push({ claim: `No surface is safe from ${short}.`, proof: "Our ratings have a top-five place on hard courts, clay and grass." });
      else if (low - high >= Math.max(5, high) && high <= 100)
        lines.push({ claim: `${start(onCourts(best))} ${best === "hard" ? "are" : "is"} where ${short} is most dangerous.`, proof: `${place(high)} on the tour there by our ratings, against ${place(low)} on ${onCourts(worst)}.` });
    }
  } else {
    const known = SURFACES.map((s) => ({ s, t: tally(results.filter((r) => r.surface === s), id) }))
      .filter(({ t }) => matchesIn(t) >= 40)
      .map((x) => ({ ...x, pct: Math.round((100 * x.t.won) / matchesIn(x.t)) }))
      .sort((x, y) => y.pct - x.pct);
    const [best, worst] = [known[0], known.at(-1)];
    if (best && worst && best.pct - worst.pct >= 6)
      lines.push({ claim: `${start(onCourts(best.s))} ${best.s === "hard" ? "were" : "was"} where ${short} did best.`, proof: `Won ${best.pct}% of matches there, against ${worst.pct}% on ${onCourts(worst.s)}.` });
  }

  if (average && rates.matches >= ENOUGH && rates.serveWon !== null && rates.returnWon !== null && average.serveWon !== null && average.returnWon !== null) {
    const serve = Math.round(rates.serveWon) - Math.round(average.serveWon);
    const back = Math.round(rates.returnWon) - Math.round(average.returnWon);
    const say = (kind: "serve" | "return", value: number, usual: number) => `Won ${Math.round(value)}% of ${kind} points ${span}. The tour average is ${Math.round(usual)}%.`;
    if (serve >= 3 && back >= 3)
      lines.push({
        claim: `${short} has the edge on serve and on return.`,
        proof: `Won ${Math.round(rates.serveWon)}% of serve points and ${Math.round(rates.returnWon)}% on return ${span}. The tour averages are ${Math.round(average.serveWon)}% and ${Math.round(average.returnWon)}%.`,
      });
    else if (back > serve && back >= 2) lines.push({ claim: `The return is ${owned(short)} weapon.`, proof: say("return", rates.returnWon, average.returnWon) });
    else if (serve > back && serve >= 2) lines.push({ claim: `The serve is ${owned(short)} weapon.`, proof: say("serve", rates.serveWon, average.serveWon) });
    else if (serve < back && serve <= -2) lines.push({ claim: `The serve is where to attack ${short}.`, proof: say("serve", rates.serveWon, average.serveWon) });
  }

  const deciders = inDeciders(results, id);
  const decided = matchesIn(deciders);
  if (decided >= 8) {
    const won = deciders.won / decided;
    if (won >= 0.65) lines.push({ claim: standings ? `Take ${short} to a deciding set at your own risk.` : `A deciding set suited ${short}.`, proof: `Won ${deciders.won} of ${decided} deciding sets ${span}.` });
    if (won <= 0.35) lines.push({ claim: `Deciding sets ${standings ? "are" : "were"} a problem for ${short}.`, proof: `Won ${deciders.won} of ${decided} ${span}.` });
  }

  const top = againstTop(results, id, 10);
  const met = matchesIn(top);
  if (met >= 5) {
    if (top.won > top.lost) lines.push({ claim: `${short} ${standings ? "beats" : "beat"} the top ten more often than not.`, proof: `Won ${top.won} of ${met} matches against them ${span}.` });
    if (top.won / met <= 0.2) lines.push({ claim: `The top ten ${standings ? "is" : "was"} a step too far.`, proof: `Won ${top.won || "none"} of ${met} matches against them ${span}.` });
  }
  return lines.slice(0, MOST);
}
