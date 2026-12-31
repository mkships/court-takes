/**
 * Turns one number, the ratings model's chance that player A wins the match,
 * into everything the simulator shows: set scores, tiebreak chances and a
 * played-out scoreline.
 *
 * The model's number always wins. We look for the pair of serve strengths that
 * reproduces it exactly, so no figure derived here can disagree with it.
 *
 * Points are independent: each player wins a fixed share of points on serve.
 */

import type { SetScore } from "../../db/schema.ts";
import type { BestOf, Side } from "../types.ts";

export interface MatchFormat {
  bestOf: BestOf;
  /** Points needed in a deciding-set tiebreak: 10 at Grand Slams, 7 elsewhere. */
  finalTiebreakTo: 7 | 10;
}

/** Each player's chance of winning a point on their own serve. */
export interface ServeChances {
  a: number;
  b: number;
}

export interface MatchOutlook {
  winChance: number;
  /** Chance of each final score in sets, most lopsided A win first. */
  setScores: { a: number; b: number; chance: number }[];
  /** Chance that the match goes to a deciding set. */
  decidingSet: number;
  /** Chance of at least one tiebreak. */
  anyTiebreak: number;
  expectedGames: number;
}

/** One game, or the tiebreak that ends a set. */
export interface PlayedGame {
  /** Counted from 0. */
  set: number;
  /** In a tiebreak, who served first. */
  server: Side;
  winner: Side;
  tiebreak?: { a: number; b: number };
}

export interface PlayedStats {
  points: number;
  servePoints: number;
  serveWon: number;
  breakPoints: number;
  breaks: number;
  /** Points that would have won the match. The winner's count includes the last one. */
  matchPoints: number;
}

export interface PlayedMatch {
  winner: Side;
  sets: SetScore[];
  games: PlayedGame[];
  stats: Record<Side, PlayedStats>;
}

const other = (side: Side): Side => (side === "a" ? "b" : "a");

/** Chance that the server holds, given the chance of winning each point. */
export function holdChance(p: number): number {
  const q = 1 - p;
  const deuce = (p * p) / (p * p + q * q);
  return p ** 4 * (1 + 4 * q + 10 * q * q) + 20 * p ** 3 * q ** 3 * deuce;
}

/** Chance that A wins a tiebreak. Who serves first does not change it. */
export function tiebreakChance(serve: ServeChances, to: 7 | 10 = 7): number {
  const aOnA = serve.a;
  const aOnB = 1 - serve.b;
  // From level at to-1 each, every pair of points has one serve each.
  const bothA = aOnA * aOnB;
  const bothB = (1 - aOnA) * (1 - aOnB);
  const level = bothA / (bothA + bothB);

  let row: number[] = [];
  for (let a = to; a >= 0; a--) {
    const next: number[] = [];
    for (let b = to; b >= 0; b--) {
      if (a >= to - 1 && b >= to - 1) next[b] = level;
      else if (a === to) next[b] = 1;
      else if (b === to) next[b] = 0;
      else {
        const p = firstServerServes(a + b) ? aOnA : aOnB;
        next[b] = p * row[b] + (1 - p) * next[b + 1];
      }
    }
    row = next;
  }
  return row[0];
}

/** Serve order in a tiebreak: one point, then two each. */
function firstServerServes(pointsPlayed: number): boolean {
  return Math.floor((pointsPlayed + 1) / 2) % 2 === 0;
}

interface SetOutcome {
  a: number;
  b: number;
  chance: number;
  tiebreak: boolean;
}

/** Every possible score of one set, with its chance. */
export function setOutcomes(serve: ServeChances, firstServer: Side, tiebreakTo: 7 | 10 = 7): SetOutcome[] {
  const aHolds = holdChance(serve.a);
  const aBreaks = 1 - holdChance(serve.b);
  const reach = new Map<string, number>([["0-0", 1]]);
  const done: SetOutcome[] = [];

  for (let played = 0; played < 12; played++) {
    const server = played % 2 === 0 ? firstServer : other(firstServer);
    const aWins = server === "a" ? aHolds : aBreaks;
    for (let a = Math.max(0, played - 6); a <= Math.min(6, played); a++) {
      const b = played - a;
      const here = reach.get(`${a}-${b}`);
      if (!here) continue;
      for (const [na, nb, p] of [[a + 1, b, aWins], [a, b + 1, 1 - aWins]] as const) {
        const chance = here * p;
        const high = Math.max(na, nb);
        const over = high === 7 || (high === 6 && Math.min(na, nb) <= 4);
        if (over) done.push({ a: na, b: nb, chance, tiebreak: false });
        else reach.set(`${na}-${nb}`, (reach.get(`${na}-${nb}`) ?? 0) + chance);
      }
    }
  }

  const level = reach.get("6-6") ?? 0;
  const aTakesIt = tiebreakChance(serve, tiebreakTo);
  done.push({ a: 7, b: 6, chance: level * aTakesIt, tiebreak: true });
  done.push({ a: 6, b: 7, chance: level * (1 - aTakesIt), tiebreak: true });
  return done;
}

/** Everything about a match between two serve strengths. */
export function matchOutlook(serve: ServeChances, format: MatchFormat): MatchOutlook {
  const need = (format.bestOf + 1) / 2;
  const cache = new Map<string, SetOutcome[]>();
  const outcomes = (first: Side, deciding: boolean) => {
    const key = `${first}${deciding}`;
    let found = cache.get(key);
    if (!found) {
      found = setOutcomes(serve, first, deciding ? format.finalTiebreakTo : 7);
      cache.set(key, found);
    }
    return found;
  };

  // State: sets each, who serves next, and whether a tiebreak has happened yet.
  type State = { a: number; b: number; server: Side; tiebreak: boolean };
  let live = new Map<string, { state: State; chance: number }>();
  const add = (into: typeof live, state: State, chance: number) => {
    const key = `${state.a}${state.b}${state.server}${state.tiebreak}`;
    const seen = into.get(key);
    if (seen) seen.chance += chance;
    else into.set(key, { state, chance });
  };
  // The toss is even.
  add(live, { a: 0, b: 0, server: "a", tiebreak: false }, 0.5);
  add(live, { a: 0, b: 0, server: "b", tiebreak: false }, 0.5);

  const finals = new Map<string, number>();
  let anyTiebreak = 0;
  let expectedGames = 0;
  let decidingSet = 0;

  while (live.size) {
    const next: typeof live = new Map();
    for (const { state, chance } of live.values()) {
      const deciding = state.a === need - 1 && state.b === need - 1;
      if (deciding) decidingSet += chance;
      for (const o of outcomes(state.server, deciding)) {
        const p = chance * o.chance;
        const games = o.a + o.b;
        expectedGames += p * games;
        const after: State = {
          a: state.a + (o.a > o.b ? 1 : 0),
          b: state.b + (o.b > o.a ? 1 : 0),
          server: games % 2 === 0 ? state.server : other(state.server),
          tiebreak: state.tiebreak || o.tiebreak,
        };
        if (after.a === need || after.b === need) {
          finals.set(`${after.a}-${after.b}`, (finals.get(`${after.a}-${after.b}`) ?? 0) + p);
          if (after.tiebreak) anyTiebreak += p;
        } else add(next, after, p);
      }
    }
    live = next;
  }

  const setScores: MatchOutlook["setScores"] = [];
  for (let b = 0; b < need; b++) setScores.push({ a: need, b, chance: finals.get(`${need}-${b}`) ?? 0 });
  for (let a = need - 1; a >= 0; a--) setScores.push({ a, b: need, chance: finals.get(`${a}-${need}`) ?? 0 });

  const winChance = setScores.reduce((sum, s) => (s.a > s.b ? sum + s.chance : sum), 0);
  return { winChance, setScores, decidingSet, anyTiebreak, expectedGames };
}

/**
 * Finds the serve strengths that give A exactly `winChance`.
 *
 * `servePoints` is the share of service points won on this tour and surface. It
 * sets the shape of the scores (more tiebreaks on grass, more breaks on clay);
 * the gap between the players is then split evenly around it.
 */
export function serveChancesFor(winChance: number, servePoints: number, format: MatchFormat): ServeChances {
  if (!(winChance > 0 && winChance < 1)) throw new RangeError("winChance must be between 0 and 1");
  if (!(servePoints > 0 && servePoints < 1)) throw new RangeError("servePoints must be between 0 and 1");
  const limit = Math.min(servePoints, 1 - servePoints) - 1e-6;
  let low = -limit;
  let high = limit;
  for (let i = 0; i < 60; i++) {
    const edge = (low + high) / 2;
    const got = matchOutlook({ a: servePoints + edge, b: servePoints - edge }, format).winChance;
    if (got < winChance) low = edge;
    else high = edge;
  }
  const edge = (low + high) / 2;
  return { a: servePoints + edge, b: servePoints - edge };
}

/** A small seeded generator (mulberry32), so a ticket number always replays the same match. */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Plays one match point by point. */
export function playMatch(serve: ServeChances, format: MatchFormat, seed: number): PlayedMatch {
  const random = seededRandom(seed);
  const need = (format.bestOf + 1) / 2;
  const sets: SetScore[] = [];
  const games: PlayedGame[] = [];
  const nothing = (): PlayedStats => ({ points: 0, servePoints: 0, serveWon: 0, breakPoints: 0, breaks: 0, matchPoints: 0 });
  const stats = { a: nothing(), b: nothing() };
  const won = { a: 0, b: 0 };

  /** First to `to` points, two clear. `winsMatch` says for whom this game would be the last. */
  const race = (to: number, serverAt: (points: number) => Side, winsMatch: (side: Side) => boolean, isGame: boolean) => {
    const score = { a: 0, b: 0 };
    while (Math.max(score.a, score.b) < to || Math.abs(score.a - score.b) < 2) {
      const server = serverAt(score.a + score.b);
      for (const side of ["a", "b"] as const) {
        if (score[side] < to - 1 || score[side] <= score[other(side)]) continue;
        if (isGame && side !== server) stats[side].breakPoints++;
        if (winsMatch(side)) stats[side].matchPoints++;
      }
      const winner: Side = random() < (server === "a" ? serve.a : 1 - serve.b) ? "a" : "b";
      score[winner]++;
      stats[winner].points++;
      stats[server].servePoints++;
      if (winner === server) stats[server].serveWon++;
    }
    return score;
  };

  let server: Side = random() < 0.5 ? "a" : "b";

  while (won.a < need && won.b < need) {
    const deciding = won.a === need - 1 && won.b === need - 1;
    const set: SetScore = { a: 0, b: 0 };
    const at = sets.length;
    while (Math.max(set.a, set.b) < 6 || Math.abs(set.a - set.b) < 2) {
      if (set.a === 6 && set.b === 6) {
        const first = server;
        const points = race(deciding ? format.finalTiebreakTo : 7, (n) => (firstServerServes(n) ? first : other(first)), (side) => won[side] === need - 1, false);
        const winner: Side = points.a > points.b ? "a" : "b";
        set.tiebreak = Math.min(points.a, points.b);
        set[winner]++;
        games.push({ set: at, server: first, winner, tiebreak: points });
        server = other(server);
        break;
      }
      const current = server;
      const game = race(4, () => current, (side) => won[side] === need - 1 && set[side] >= 5 && set[side] > set[other(side)], true);
      const winner: Side = game.a > game.b ? "a" : "b";
      set[winner]++;
      if (winner !== current) stats[winner].breaks++;
      games.push({ set: at, server: current, winner });
      server = other(server);
    }
    sets.push(set);
    won[set.a > set.b ? "a" : "b"]++;
  }
  return { winner: won.a > won.b ? "a" : "b", sets, games, stats };
}
