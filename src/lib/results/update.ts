import "server-only";
import { and, count, eq, gt, max, min } from "drizzle-orm";
import { db } from "@/db";
import { pastResults } from "@/db/schema";
import type { Tour } from "@/lib/types";
import { parsePlayers, parseSeason, type ArchiveMatch, type ServeCounts } from "./archive.ts";
import { spelled } from "./names.ts";
import { parseRecent, type RecentMatch } from "./tennismylife.ts";

/** For cached pages that read `past_results`. */
export const RESULTS_TAG = "past-results";

const ARCHIVE = "https://raw.githubusercontent.com/Aneeshers/tennis-sackmann-archive/main";
const TENNISMYLIFE = "https://stats.tennismylife.org/data";
const FIRST_SEASON = 1968;
/** Matching TennisMyLife's players needs the archive's names from this many seasons. */
const NAMED_SEASONS = 5;
/** Rows in one insert. Postgres allows 65,535 values, and a row has 36. */
const ROWS = 1000;

type NewRow = typeof pastResults.$inferInsert;
type Db = ReturnType<typeof db>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export interface UpdateReport {
  added: Record<string, number>;
  /** Older seasons still to load. The next run carries on. */
  seasonsLeft: number;
  problems: string[];
}

const TEAM = /^(davis|bjk|billie jean king|fed(eration)?|atp|united|laver|hopman|world team) cup/i;
const LEVELS: Record<string, NewRow["level"]> = { G: "slam", F: "finals", M: "masters", PM: "masters", T1: "masters", D: "team" };

const serving = (c?: ServeCounts) => (c ? [c.aces, c.doubleFaults, c.played, c.firstIn, c.firstWon, c.secondWon, c.breaksFaced, c.breaksSaved] : Array<null>(8).fill(null));

function toRow(m: ArchiveMatch | RecentMatch, source: NewRow["source"], position: number): NewRow {
  const [wAces, wDoubles, wPoints, wIn, wFirst, wSecond, wFaced, wSaved] = serving(m.served?.winner);
  const [lAces, lDoubles, lPoints, lIn, lFirst, lSecond, lFaced, lSaved] = serving(m.served?.loser);
  return {
    source, position, tour: m.tour, season: m.season, startsOn: m.date, playedOn: "day" in m ? m.day : m.date,
    tournamentId: m.tournamentId, event: m.tournament, level: TEAM.test(m.tournament) ? "team" : (LEVELS[m.level] ?? "tour"),
    round: m.round, surface: m.surface, bestOf: m.bestOf, score: m.score, walkover: m.walkover,
    winner: m.winner.id, winnerName: spelled(m.winner.name), winnerRank: m.winner.rank,
    loser: m.loser.id, loserName: spelled(m.loser.name), loserRank: m.loser.rank,
    winnerAces: wAces, winnerDoubleFaults: wDoubles, winnerServePoints: wPoints, winnerFirstIn: wIn,
    winnerFirstWon: wFirst, winnerSecondWon: wSecond, winnerBreaksFaced: wFaced, winnerBreaksSaved: wSaved,
    loserAces: lAces, loserDoubleFaults: lDoubles, loserServePoints: lPoints, loserFirstIn: lIn,
    loserFirstWon: lFirst, loserSecondWon: lSecond, loserBreaksFaced: lFaced, loserBreaksSaved: lSaved,
  };
}

async function insert(tx: Tx, rows: NewRow[]) {
  for (let i = 0; i < rows.length; i += ROWS) await tx.insert(pastResults).values(rows.slice(i, i + ROWS));
}

/**
 * Brings `past_results` up to date: the archive's newest season and TennisMyLife's results since
 * the archive ended, then any older seasons the table does not have yet. Safe to run at any time.
 * It stops starting new seasons at `until`, because a first run has over a hundred files to load.
 */
export async function updateResults(now = new Date(), until = Infinity, fetcher: typeof fetch = fetch): Promise<UpdateReport> {
  const report: UpdateReport = { added: {}, seasonsLeft: 0, problems: [] };
  /** Undefined for a file that does not exist, such as a new season's before its first match. */
  const text = async (url: string) => {
    const res = await fetcher(url, { signal: AbortSignal.timeout(60_000) }).catch((e: Error) => {
      throw new Error(`${url} could not be reached: ${e.message}`);
    });
    if (res.status === 404) return undefined;
    if (!res.ok) throw new Error(`${url} answered ${res.status}`);
    return res.text();
  };
  const year = now.getUTCFullYear();

  for (const tour of ["ATP", "WTA"] as const) {
    // One bad file must not stop the other tour, or the archive's seasons.
    for (const step of [updateRecent, loadArchive])
      try {
        await step(tour, { year, until, text, report });
      } catch (e) {
        report.problems.push(`${tour}: ${e instanceof Error ? e.message : e}`);
      }
  }
  return report;
}

interface Run {
  year: number;
  until: number;
  text: (url: string) => Promise<string | undefined>;
  report: UpdateReport;
}

const archiveSeason = async (tour: Tour, season: number, text: Run["text"]) => {
  const name = tour.toLowerCase();
  const file = await text(`${ARCHIVE}/${name}/${name}_matches_${season}.csv`);
  return file === undefined ? [] : parseSeason(file, tour, season);
};

async function replaceSeason(tour: Tour, season: number, matches: ArchiveMatch[]) {
  await db().transaction(async (tx) => {
    await tx.delete(pastResults).where(and(eq(pastResults.source, "archive"), eq(pastResults.tour, tour), eq(pastResults.season, season)));
    await insert(tx, matches.map((m, i) => toRow(m, "archive", i)));
  });
}

async function updateRecent(tour: Tour, { year, text, report }: Run) {
  const name = tour.toLowerCase();
  const years = Array.from({ length: NAMED_SEASONS + 1 }, (_, i) => year - NAMED_SEASONS + i);
  const [seasons, playerFile] = await Promise.all([Promise.all(years.map((y) => archiveSeason(tour, y, text))), text(`${ARCHIVE}/${name}/${name}_players.csv`)]);
  const archive = seasons.flat();
  if (!archive.length || !playerFile) throw new Error("the archive's files are missing");
  const newest = archive.at(-1)!;

  const recentYears = years.filter((y) => y >= newest.season);
  const files = (await Promise.all(recentYears.map(async (season) => ({ season, text: await text(`${TENNISMYLIFE}/${season}${tour === "WTA" ? "_wta" : ""}.csv`) }))))
    .filter((f): f is { season: number; text: string } => f.text !== undefined);
  const { matches } = parseRecent(files, tour, archive, parsePlayers(playerFile, tour));

  const ours = and(eq(pastResults.source, "tennismylife"), eq(pastResults.tour, tour));
  const [held] = await db().select({ n: count() }).from(pastResults).where(and(ours, gt(pastResults.startsOn, newest.date)));
  // Results only ever grow. A file that lost some was cut short.
  if (matches.length < held.n * 0.95) throw new Error(`TennisMyLife has ${matches.length} results where we hold ${held.n}, so nothing was replaced`);

  // Both in one step, so a tournament that moves into the archive is never there twice or missing.
  await db().transaction(async (tx) => {
    await tx.delete(pastResults).where(ours);
    await tx.delete(pastResults).where(and(eq(pastResults.source, "archive"), eq(pastResults.tour, tour), eq(pastResults.season, newest.season)));
    await insert(tx, seasons[years.indexOf(newest.season)].map((m, i) => toRow(m, "archive", i)));
    await insert(tx, matches.map((m, i) => toRow(m, "tennismylife", i)));
  });
  report.added[`${tour} recent`] = matches.length;
}

/** Loads the seasons the table does not have, newest first. */
async function loadArchive(tour: Tour, { year, until, text, report }: Run) {
  const rows = await db().selectDistinct({ season: pastResults.season }).from(pastResults).where(and(eq(pastResults.source, "archive"), eq(pastResults.tour, tour)));
  const held = new Set(rows.map((r) => r.season));
  const missing = Array.from({ length: year - FIRST_SEASON + 1 }, (_, i) => year - i).filter((s) => !held.has(s));
  let left = missing.length;
  for (const season of missing) {
    if (Date.now() >= until) break;
    const matches = await archiveSeason(tour, season, text);
    // The archive ends months or years before today.
    if (!matches.length && season > year - NAMED_SEASONS) {
      left--;
      continue;
    }
    if (!matches.length) throw new Error(`the archive has no results for ${season}`);
    await replaceSeason(tour, season, matches);
    report.added[`${tour} archive`] = (report.added[`${tour} archive`] ?? 0) + matches.length;
    left--;
  }
  report.seasonsLeft += left;
}

/** The day of a tour's newest result. Null until every season is in, because head-to-heads would be wrong before that. */
export async function resultsTo(tour: Tour): Promise<string | null> {
  const [row] = await db().select({ day: max(pastResults.playedOn), first: min(pastResults.season) }).from(pastResults).where(eq(pastResults.tour, tour));
  return row?.first === FIRST_SEASON ? row.day : null;
}
