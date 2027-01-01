import type { SetScore } from "@/db/schema";
import type { MatchStats } from "@/lib/preview/facts";
import type { MatchPlayer, Side, Surface, Tour } from "@/lib/types";
import { isDone, type Level, type Status } from "./types";

export interface BoardRow {
  id: string;
  tour: Tour;
  event: { id: string; name: string; country?: string; level: Level; surface: Surface };
  round: string;
  startsAt: string | null;
  status: Status;
  winner: Side | null;
  sets: SetScore[];
  a: MatchPlayer;
  b: MatchPlayer;
  /** The model's locked chance for `a`, or null before it is made. */
  chanceA: number | null;
  why: string | null;
  /** AI wrote `why`. Otherwise it is a sentence built from our own numbers. */
  ai?: boolean;
  /** Up to two more sentences by AI. */
  more?: string[];
  /** One of a day's Daily Takes. */
  eight?: boolean;
  /** Whether it has a page at /match/<id>. */
  preview: boolean;
  /** From the stats stored with the preview, so a match without one has none. */
  numbers?: Record<Side, Numbers>;
}

/** What the list says about a player beside the win chance. */
export interface Numbers {
  rank?: number;
  /** Wins against this opponent. */
  h2h: number;
  /** Won and lost in the latest ten matches, such as "7–3". */
  form?: string;
}

/** The few numbers of a preview that help a fan compare two players at a glance. */
export function numbersOf(stats: Pick<MatchStats, Side | "meetings">): Record<Side, Numbers> {
  const of = (side: Side): Numbers => {
    const { rank, recent } = stats[side];
    const won = recent?.filter(Boolean).length ?? 0;
    return { rank, h2h: stats.meetings.filter((m) => m.winner === side).length, form: recent?.length ? `${won}–${recent.length - won}` : undefined };
  };
  return { a: of("a"), b: of("b") };
}

export interface Board {
  rows: BoardRow[];
  /** When the schedule or scores were last fetched. */
  updatedAt: string | null;
}

/** The calendar day a moment falls on in a timezone, as YYYY-MM-DD. */
export const dayIn = (timeZone: string, at: Date | string) =>
  // en-CA writes dates as YYYY-MM-DD.
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(at));

export function shiftDay(day: string, by: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
}

export interface BoardGroup {
  key: string;
  name: string;
  country?: string;
  surface: Surface;
  tours: Tour[];
  rows: BoardRow[];
}

const LEVELS: Level[] = ["slam", "finals", "masters", "team", "tour"];

/** One day for one fan, by tournament. An event with both tours is one group. */
export function boardFor(rows: BoardRow[], pick: { day: string; timeZone: string; tour?: Tour }): BoardGroup[] {
  return group(rows.filter((r) => r.startsAt && dayIn(pick.timeZone, r.startsAt) === pick.day && (!pick.tour || r.tour === pick.tour)));
}

/** Matches whose start time has not been set, so they belong to no day yet. */
export const untimed = (rows: BoardRow[], tour?: Tour) => group(rows.filter((r) => !r.startsAt && (!tour || r.tour === tour)));

function group(rows: BoardRow[]): BoardGroup[] {
  const groups = new Map<string, BoardGroup & { level: number }>();
  for (const row of rows) {
    // The surface keeps apart two events that share a name but not a venue.
    const key = `${row.event.name.toLowerCase()}|${row.event.surface}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { key, name: row.event.name, surface: row.event.surface, tours: [], rows: [], level: LEVELS.length }));
    g.country ??= row.event.country;
    g.level = Math.min(g.level, LEVELS.indexOf(row.event.level));
    if (!g.tours.includes(row.tour)) g.tours.push(row.tour);
    g.rows.push(row);
  }
  const order = (r: BoardRow) => (r.status === "in_progress" ? 0 : isDone(r) ? 2 : 1);
  for (const g of groups.values())
    g.rows.sort((x, y) => order(x) - order(y) || (x.startsAt ?? "").localeCompare(y.startsAt ?? "") || x.id.localeCompare(y.id));
  return [...groups.values()].sort((x, y) => x.level - y.level || x.name.localeCompare(y.name));
}
