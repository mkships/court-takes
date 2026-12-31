import "server-only";
import { inArray, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { pastResults, players, rankings } from "@/db/schema";
import { loadBoard, MATCHES_TAG } from "@/lib/matches/read";
import { loadLists } from "@/lib/rankings/lists";
import { RANKINGS_TAG } from "@/lib/rankings/store";
import { RESULTS_TAG, resultsTo } from "@/lib/results/update";
import type { Tour } from "@/lib/types";
import { withWins } from "./wins";

export interface Rival {
  id: string;
  name: string;
  short: string;
  country: string | null;
  won: number;
}

/** Two players who met often, the one with more wins first. */
export type Rivalry = [Rival, Rival];

export interface Rivalries {
  /** Between two players in today's official top 100. */
  now: Record<Tour, Rivalry[]>;
  /** Of all time, back to 1968. */
  ever: Record<Tour, Rivalry[]>;
}

const SHOWN = 6;
const TOURS: Tour[] = ["ATP", "WTA"];

/** The pairs who met most, walkovers not counted. */
async function mostPlayed(tour: Tour, today: boolean) {
  const { winner, loser } = pastResults;
  const top = sql`(select ${rankings.playerId} from ${rankings} where ${rankings.tour} = ${tour} and ${rankings.position} <= 100)`;
  const { rows } = await db().execute<{ a: string; b: string; a_won: number; b_won: number }>(sql`
    select least(${winner}, ${loser}) as a, greatest(${winner}, ${loser}) as b,
      (count(*) filter (where ${winner} < ${loser}))::int as a_won, (count(*) filter (where ${winner} > ${loser}))::int as b_won
    from ${pastResults}
    where ${pastResults.tour} = ${tour} and not ${pastResults.walkover} ${today ? sql`and ${winner} in ${top} and ${loser} in ${top}` : sql``}
    group by 1, 2 order by count(*) desc, max(${pastResults.playedOn}) desc limit ${SHOWN}`);
  return rows;
}

/** Null until every season is in, because the counts would be wrong. */
export async function loadRivalries(): Promise<Rivalries | null> {
  "use cache";
  cacheTag(RESULTS_TAG, RANKINGS_TAG);
  cacheLife("hours");
  if (!process.env.DATABASE_URL || !(await Promise.all(TOURS.map(resultsTo))).every(Boolean)) return null;
  const [now, ever] = await Promise.all([true, false].map((today) => Promise.all(TOURS.map((tour) => mostPlayed(tour, today)))));
  const ids = [...new Set([...now!, ...ever!].flat().flatMap((r) => [r.a, r.b]))];
  const people = new Map(ids.length ? (await db().select().from(players).where(inArray(players.id, ids))).map((p) => [p.id, p]) : []);
  const pairs = (rows: (typeof now)[number] | undefined) =>
    (rows ?? []).flatMap((r): Rivalry[] => {
      const [a, b] = [people.get(r.a), people.get(r.b)];
      if (!a || !b) return [];
      const side = (p: typeof a, won: number): Rival => ({ id: p.id, name: p.name, short: p.short, country: p.country, won });
      const two: Rivalry = [side(a, r.a_won), side(b, r.b_won)];
      return [r.b_won > r.a_won ? [two[1], two[0]] : two];
    });
  return { now: { ATP: pairs(now![0]), WTA: pairs(now![1]) }, ever: { ATP: pairs(ever![0]), WTA: pairs(ever![1]) } };
}

export interface Coming {
  id: string;
  event: string;
  startsAt: string;
  a: Omit<Rival, "won">;
  b: Omit<Rival, "won">;
  /** Missing until every season is in. */
  winsA?: number;
  winsB?: number;
}

const AHEAD = 36 * 3_600_000;

/** The best-ranked match-ups of the next day and a half, in playing order. They come from the stored schedule, so they cost no requests. */
export async function loadComing(): Promise<Coming[]> {
  "use cache";
  cacheTag(MATCHES_TAG, RESULTS_TAG, RANKINGS_TAG);
  cacheLife("minutes");
  if (!process.env.DATABASE_URL) return [];
  const [board, ...lists] = await Promise.all([loadBoard(), ...TOURS.map(loadLists)]);
  const rank = new Map(lists.flatMap((l) => l.official.map((p) => [p.id, p.position])));
  const weight = (id: string) => rank.get(id) ?? 150;
  const now = Date.now();
  const soon = board.rows
    .filter((m) => m.status === "scheduled" && m.startsAt && Date.parse(m.startsAt) > now && Date.parse(m.startsAt) < now + AHEAD)
    .sort((x, y) => weight(x.a.id) + weight(x.b.id) - weight(y.a.id) - weight(y.b.id))
    .slice(0, SHOWN)
    .map((m) => ({ id: m.id, tour: m.tour, event: m.event.name, startsAt: m.startsAt!, a: { ...m.a, country: m.a.country ?? null }, b: { ...m.b, country: m.b.country ?? null }, winsA: undefined as number | undefined, winsB: undefined as number | undefined }));
  return (await withWins(soon)).sort((x, y) => x.startsAt.localeCompare(y.startsAt));
}
