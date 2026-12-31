import type { Surface } from "../types.ts";
import type { Era } from "./matchup.ts";

interface Levels {
  overall: number;
  hard: number;
  clay: number;
  grass: number;
}

interface CareerRow extends Levels {
  id: string;
  kind: "peak" | "season";
  season: number | null;
  startsOn: string;
  endsOn: string;
  wins: number;
  losses: number;
}

interface CurrentRow extends Levels {
  asOf: string;
  lastPlayed: string | null;
}

const levels = ({ overall, hard, clay, grass }: Levels): Levels => ({ overall, hard, clay, grass });

/** "2013", "2006–07" or "1999–2000". */
export function yearsLabel(startsOn: string, endsOn: string) {
  const [from, to] = [startsOn.slice(0, 4), endsOn.slice(0, 4)];
  if (from === to) return from;
  return `${from}–${from.slice(0, 2) === to.slice(0, 2) ? to.slice(2) : to}`;
}

/** Whether a player had a match in the year before the ratings were made. */
function stillPlaying({ asOf, lastPlayed }: CurrentRow) {
  if (!lastPlayed) return false;
  const yearBefore = new Date(asOf);
  yearBefore.setUTCFullYear(yearBefore.getUTCFullYear() - 1);
  return new Date(lastPlayed) >= yearBefore;
}

/** The years a player can be picked from: their peak, now if they still play, then each season, latest first. */
export function careerEras(playerId: string, rows: CareerRow[], current?: CurrentRow): Era[] {
  const peak = rows.find((r) => r.kind === "peak");
  const seasons = rows.filter((r) => r.kind === "season").sort((x, y) => (y.season ?? 0) - (x.season ?? 0));
  const record = ({ wins, losses }: CareerRow) => ({ wins, losses });
  return [
    ...(peak
      ? [
          {
            id: peak.id,
            label: `Peak, ${yearsLabel(peak.startsOn, peak.endsOn)}`,
            ratings: levels(peak),
            years: { from: Number(peak.startsOn.slice(0, 4)), to: Number(peak.endsOn.slice(0, 4)) },
            record: record(peak),
          },
        ]
      : []),
    ...(current && stillPlaying(current) ? [{ id: `${playerId}-now`, label: "Now", ratings: levels(current) }] : []),
    ...seasons.map((s) => ({ id: s.id, label: String(s.season), ratings: levels(s), years: { from: s.season!, to: s.season! }, record: record(s) })),
  ];
}

/** The years of a career for the bars under a name: a place for every year, empty where there was no season. Heights run from 0 to 1. */
export function careerYears(eras: Era[], surface: Surface): { year: number; era?: Era; height: number }[] {
  const seasons = eras.filter((e) => e.years && !e.id.endsWith("-peak"));
  if (!seasons.length) return [];
  const level = (e: Era) => (e.ratings.overall + e.ratings[surface]) / 2;
  const levels = seasons.map(level);
  const [low, high] = [Math.min(...levels), Math.max(...levels)];
  const years = seasons.map((e) => e.years!.from);
  const first = Math.min(...years);
  return Array.from({ length: Math.max(...years) - first + 1 }, (_, i) => {
    const era = seasons.find((e) => e.years!.from === first + i);
    return { year: first + i, era, height: era ? (high === low ? 1 : (level(era) - low) / (high - low)) : 0 };
  });
}
