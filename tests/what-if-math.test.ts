import { expect, test } from "vitest";
import { holdChance, matchOutlook, playMatch, serveChancesFor, setOutcomes, tiebreakChance, type MatchFormat } from "@/lib/what-if/match-math";
import type { BestOf } from "@/lib/types";

const near = (x: number, y: number, tol = 1e-9) => expect(Math.abs(x - y), `${x} should be within ${tol} of ${y}`).toBeLessThanOrEqual(tol);
const bo3: MatchFormat = { bestOf: 3, finalTiebreakTo: 7 };
const bo5: MatchFormat = { bestOf: 5, finalTiebreakTo: 10 };

test("hold chance matches known values", () => {
  near(holdChance(0.5), 0.5);
  near(holdChance(0.6), 0.7357, 1e-4);
  near(holdChance(0.65), 0.8296, 1e-4);
});

test("equal players split everything", () => {
  near(tiebreakChance({ a: 0.65, b: 0.65 }), 0.5);
  near(matchOutlook({ a: 0.65, b: 0.65 }, bo5).winChance, 0.5);
});

test("a set's scores add up, and who serves first does not change who wins it", () => {
  for (const to of [7, 10] as const) {
    const serve = { a: 0.68, b: 0.61 };
    const wins = (["a", "b"] as const).map((first) => {
      const all = setOutcomes(serve, first, to);
      near(all.reduce((s, o) => s + o.chance, 0), 1);
      return all.filter((o) => o.a > o.b).reduce((s, o) => s + o.chance, 0);
    });
    near(wins[0], wins[1], 1e-9);
  }
});

test("the model's chance is reproduced exactly, in every format", () => {
  for (const format of [bo3, bo5]) for (const base of [0.55, 0.62, 0.67]) for (const target of [0.02, 0.3, 0.5, 0.58, 0.9, 0.98]) {
    const o = matchOutlook(serveChancesFor(target, base, format), format);
    near(o.winChance, target, 1e-6);
    near(o.setScores.reduce((s, x) => s + x.chance, 0), 1);
  }
});

test("swapping the players mirrors the result", () => {
  const x = matchOutlook({ a: 0.67, b: 0.62 }, bo5);
  const y = matchOutlook({ a: 0.62, b: 0.67 }, bo5);
  near(x.winChance, 1 - y.winChance);
  near(x.anyTiebreak, y.anyTiebreak);
  x.setScores.forEach((s, i) => near(s.chance, y.setScores[5 - i].chance));
});

test("played matches agree with the calculated chances", () => {
  const n = 20000;
  for (const format of [bo3, bo5]) {
    const serve = serveChancesFor(0.62, 0.65, format);
    const o = matchOutlook(serve, format);
    let wins = 0, ties = 0, full = 0, games = 0;
    for (let i = 0; i < n; i++) {
      const m = playMatch(serve, format, i);
      if (m.winner === "a") wins++;
      if (m.sets.some((s) => s.tiebreak)) ties++;
      if (m.sets.length === format.bestOf) full++;
      games += m.sets.reduce((s, x) => s + x.a + x.b, 0);
    }
    near(wins / n, 0.62, 0.015);
    near(ties / n, o.anyTiebreak, 0.015);
    near(full / n, o.decidingSet, 0.015);
    near(games / n, o.expectedGames, 0.25);
  }
});

test("every played score is a legal tennis score", () => {
  for (const bestOf of [3, 5] as BestOf[]) {
    for (let i = 0; i < 2000; i++) {
      const { sets, winner } = playMatch({ a: 0.7, b: 0.68 }, { bestOf, finalTiebreakTo: 10 }, i);
      for (const s of sets) {
        const [high, low] = [Math.max(s.a, s.b), Math.min(s.a, s.b)];
        expect((high === 6 && low <= 4) || (high === 7 && low >= 5 && low <= 6)).toBe(true);
        expect(s.tiebreak !== undefined).toBe(low === 6);
      }
      const won = sets.filter((s) => (winner === "a" ? s.a > s.b : s.b > s.a)).length;
      expect(won).toBe((bestOf + 1) / 2);
    }
  }
});

test("the same ticket number replays the same match", () => {
  const s = { a: 0.66, b: 0.64 };
  expect(playMatch(s, bo5, 4217)).toEqual(playMatch(s, bo5, 4217));
  expect(playMatch(s, bo5, 4217)).not.toEqual(playMatch(s, bo5, 4218));
});

test("impossible inputs are refused", () => {
  expect(() => serveChancesFor(0, 0.6, bo3)).toThrow();
  expect(() => serveChancesFor(1, 0.6, bo3)).toThrow();
});
