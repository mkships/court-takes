import "server-only";
import { and, asc, desc, eq, gt, gte, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { matches, matchPreviews, pastResults, playerEras, players, ratings, tournaments } from "@/db/schema";
import { MATCHES_TAG } from "@/lib/matches/read";
import { eventName } from "@/lib/preview/stats";
import { RANKINGS_TAG, rankNow } from "@/lib/rankings/store";
import { RESULTS_TAG, resultsTo } from "@/lib/results/update";
import type { Surface, Tour } from "@/lib/types";
import type { Standings } from "./lines";
import { ratesFrom, type Rates, type Result, type Serving } from "./results";

export interface Person {
  id: string;
  tour: Tour;
  name: string;
  short: string;
  country: string | null;
  bornOn: string | null;
}

/** An opponent as a results row names them. `known` means they have a page. */
export interface Opponent {
  name: string;
  short: string;
  known: boolean;
}

/** `startsOn` is the event's first day, which `date` is not where the source has the match's own day. */
export type NamedResult = Result & { startsOn: string; opponents: Record<string, Opponent> };

type Row = typeof pastResults.$inferSelect;

function serving(r: Row, side: "winner" | "loser"): Serving | null {
  const points = r[`${side}ServePoints`];
  if (!points) return null;
  return {
    points,
    aces: r[`${side}Aces`] ?? 0,
    doubleFaults: r[`${side}DoubleFaults`] ?? 0,
    firstIn: r[`${side}FirstIn`] ?? 0,
    firstWon: r[`${side}FirstWon`] ?? 0,
    secondWon: r[`${side}SecondWon`] ?? 0,
    breaksFaced: r[`${side}BreaksFaced`] ?? 0,
    breaksSaved: r[`${side}BreaksSaved`] ?? 0,
  };
}

/** Results that match, newest first. */
async function read(where: SQL | undefined): Promise<NamedResult[]> {
  const w = alias(players, "w");
  const l = alias(players, "l");
  const rows = await db()
    .select({ r: pastResults, w: { name: w.name, short: w.short }, l: { name: l.name, short: l.short } })
    .from(pastResults)
    .leftJoin(w, eq(w.id, pastResults.winner))
    .leftJoin(l, eq(l.id, pastResults.loser))
    .where(where);
  rows.sort((x, y) => y.r.playedOn.localeCompare(x.r.playedOn) || y.r.position - x.r.position);
  const named = (p: { name: string; short: string } | null, name: string): Opponent => (p ? { ...p, known: true } : { name, short: name, known: false });
  return rows.map(({ r, w, l }) => ({
    tour: r.tour,
    date: r.playedOn,
    startsOn: r.startsOn,
    season: r.season,
    event: eventName(r.event),
    level: r.level,
    round: r.round,
    surface: r.surface,
    winner: r.winner,
    loser: r.loser,
    winnerRank: r.winnerRank,
    loserRank: r.loserRank,
    score: r.score,
    walkover: r.walkover,
    winnerServing: serving(r, "winner"),
    loserServing: serving(r, "loser"),
    opponents: { [r.winner]: named(w, r.winnerName), [r.loser]: named(l, r.loserName) },
  }));
}

export const resultsOf = (id: string) => read(or(eq(pastResults.winner, id), eq(pastResults.loser, id)));

export const meetingsOf = (a: string, b: string) =>
  read(or(and(eq(pastResults.winner, a), eq(pastResults.loser, b)), and(eq(pastResults.winner, b), eq(pastResults.loser, a))));

export async function findPerson(id: string): Promise<Person | null> {
  const [found] = await db().select().from(players).where(eq(players.id, id));
  return found ?? null;
}

/** The players with these ids. Null when one is unknown, or two can't be compared. */
export async function findPeople(ids: string[]): Promise<Person[] | null> {
  if (!process.env.DATABASE_URL || new Set(ids).size < ids.length) return null;
  const people = (await Promise.all(ids.map(findPerson))).filter((p) => p !== null);
  return people.length === ids.length && people.every((p) => p.tour === people[0]!.tour) ? people : null;
}

export interface Now {
  asOf: string;
  lastPlayed: string;
  /** The official ranking. */
  rank: number | null;
  standings: Standings;
}

/** Fewer matches in 52 weeks than this, and a rating says more about the past than about today. */
const REGULAR = 10;

export type RatedPlayer = Person & Now;

/** Everyone who played on a tour in its last 52 weeks, best rating first, with where they stand among those who play regularly. */
export async function tourStandings(tour: Tour): Promise<RatedPlayer[]> {
  "use cache";
  cacheTag(RESULTS_TAG, RANKINGS_TAG);
  cacheLife("hours");
  const newest = await resultsTo(tour);
  if (!newest) return [];
  const year = and(eq(pastResults.tour, tour), gte(pastResults.season, Number(newest.slice(0, 4)) - 1), eq(pastResults.walkover, false), sql`${pastResults.playedOn} >= ${newest}::date - 364`);
  const [rows, appearances] = await Promise.all([
    db().select({ p: players, r: ratings, rank: rankNow(players.tour, players.id, ratings.rank) }).from(ratings).innerJoin(players, eq(players.id, ratings.playerId)).where(and(eq(players.tour, tour), sql`${ratings.lastPlayed} >= ${newest}::date - 364`)).orderBy(desc(ratings.overall)),
    db().select({ winner: pastResults.winner, loser: pastResults.loser }).from(pastResults).where(year),
  ]);
  const matchesPlayed = new Map<string, number>();
  for (const { winner, loser } of appearances) for (const id of [winner, loser]) matchesPlayed.set(id, (matchesPlayed.get(id) ?? 0) + 1);
  const regular = (id: string) => (matchesPlayed.get(id) ?? 0) >= REGULAR;

  const standing = (k: "overall" | Surface) => {
    const order = rows.filter(({ p }) => regular(p.id)).map(({ r }) => r[k]).sort((x, y) => y - x);
    return ({ p, r }: (typeof rows)[number]) => ({ rating: r[k], matches: r[`${k}Matches`], place: regular(p.id) ? order.indexOf(r[k]) + 1 : null });
  };
  const at = { overall: standing("overall"), hard: standing("hard"), clay: standing("clay"), grass: standing("grass") };
  return rows.map((row) => ({
    ...row.p, asOf: row.r.asOf, lastPlayed: row.r.lastPlayed!, rank: row.rank,
    standings: { overall: at.overall(row), hard: at.hard(row), clay: at.clay(row), grass: at.grass(row) },
  }));
}

/** Null for a player who has stopped. */
export const standingsOf = async (id: string, tour: Tour): Promise<Now | null> => (await tourStandings(tour)).find((p) => p.id === id) ?? null;

export type Averages = Record<"overall" | Surface, Rates | null>;

/** What the whole tour did over the 52 weeks to its newest result, overall and by surface. */
export async function tourAverages(tour: Tour): Promise<Averages> {
  "use cache";
  cacheTag(RESULTS_TAG);
  cacheLife("hours");
  const t = pastResults;
  const both = (k: "Aces" | "DoubleFaults" | "ServePoints" | "FirstIn" | "FirstWon" | "SecondWon" | "BreaksFaced" | "BreaksSaved") =>
    sql<number>`coalesce(sum(${t[`winner${k}`]} + ${t[`loser${k}`]}), 0)::int`;
  const newest = await resultsTo(tour);
  const none: Averages = { overall: null, hard: null, clay: null, grass: null };
  if (!newest) return none;
  const rows = await db()
    .select({
      surface: t.surface, all: sql<number>`grouping(${t.surface})`, matches: sql<number>`count(*)::int`,
      aces: both("Aces"), doubleFaults: both("DoubleFaults"), points: both("ServePoints"), firstIn: both("FirstIn"),
      firstWon: both("FirstWon"), secondWon: both("SecondWon"), breaksFaced: both("BreaksFaced"), breaksSaved: both("BreaksSaved"),
    })
    .from(t)
    .where(and(eq(t.tour, tour), gte(t.season, Number(newest.slice(0, 4)) - 1), sql`${t.playedOn} >= ${newest}::date - 364`, gt(t.winnerServePoints, 0), gt(t.loserServePoints, 0)))
    .groupBy(sql`grouping sets ((${t.surface}), ())`);
  for (const { surface, all, matches, ...sums } of rows) {
    const key = all ? "overall" : surface;
    if (key) none[key] = ratesFrom(sums, sums, matches);
  }
  return none;
}

export interface SeasonRating {
  season: number;
  rating: number;
}

export async function careerRatings(id: string): Promise<{ seasons: SeasonRating[]; hasPeak: boolean }> {
  const rows = await db().select().from(playerEras).where(eq(playerEras.playerId, id)).orderBy(asc(playerEras.season));
  return { seasons: rows.flatMap((r) => (r.kind === "season" && r.season ? [{ season: r.season, rating: r.overall }] : [])), hasPeak: rows.some((r) => r.kind === "peak") };
}

export interface NextMatch {
  id: string;
  event: string;
  round: string;
  surface: Surface;
  startsAt: string | null;
  opponent: { id: string; name: string };
  hasPreview: boolean;
}

/** Their next match on the board, once the draw has it. */
export async function nextMatch(id: string): Promise<NextMatch | null> {
  "use cache";
  cacheTag(MATCHES_TAG);
  cacheLife("minutes");
  const a = alias(players, "a");
  const b = alias(players, "b");
  const [m] = await db()
    .select({ m: matches, t: tournaments, a, b, preview: matchPreviews.matchId })
    .from(matches)
    .innerJoin(tournaments, eq(tournaments.id, matches.tournamentId))
    .innerJoin(a, eq(a.id, matches.playerA))
    .innerJoin(b, eq(b.id, matches.playerB))
    .leftJoin(matchPreviews, eq(matchPreviews.matchId, matches.id))
    .where(and(eq(matches.status, "scheduled"), or(eq(matches.playerA, id), eq(matches.playerB, id)), or(sql`${matches.startsAt} is null`, sql`${matches.startsAt} > now() - interval '6 hours'`)))
    .orderBy(asc(matches.startsAt))
    .limit(1);
  if (!m) return null;
  const other = m.a.id === id ? m.b : m.a;
  return { id: m.m.id, event: m.t.name, round: m.m.round, surface: m.t.surface, startsAt: m.m.startsAt?.toISOString() ?? null, opponent: { id: other.id, name: other.name }, hasPreview: m.preview !== null };
}
