import { beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import { asPercent } from "@/lib/elo";
import practiceDay from "@/data/practice-day.json";
import { applyChanges, likelyExits, roundIndex, roundName, titleChances, type DrawMatch, type Slot } from "@/lib/titles/chances";
import { drawPath, parseDraw } from "@/lib/titles/fetch";
import { boardFor, shiftDay } from "@/lib/matches/board";
import { practiceTitles } from "@/lib/titles/load";
import { practiceBoard } from "@/lib/titles/practice";
import { planDraws, type PlannedEvent } from "@/lib/titles/plan";
import { readTitles, syncTitles } from "@/lib/titles/store";
import { chanceText } from "@/lib/titles/view";
import { rebuildDraw } from "../scripts/draws";
import type { ArchiveMatch } from "@/lib/results/archive";
import { emptyTables, testDb } from "./helpers/db";

vi.mock("@/db", async () => ({ db: () => testDb }));

const p = (...ids: string[]): Slot[] => ids.map((player) => ({ player }));
const even = (): number => 0.5;
/** Beats everyone 80% of the time if earlier in the alphabet. */
const ordered = (a: string | null, b: string | null): number => ((a ?? "~") < (b ?? "~") ? 0.8 : 0.2);
const titles = (slots: Slot[], matches: DrawMatch[] = [], beats = ordered) => Object.fromEntries(titleChances(slots, matches, beats).map((c) => [c.player, c.title]));
const sum = (o: Record<string, number>) => Object.values(o).reduce((s, n) => s + n, 0);

describe("title chances", () => {
  it("splits an even draw evenly", () => {
    expect(titles(p("a", "b", "c", "d"), [], even)).toEqual({ a: 0.25, b: 0.25, c: 0.25, d: 0.25 });
  });
  it("matches a draw worked out by hand", () => {
    // a beats b (0.8), then c (0.8) or d (0.8).
    // c beats d (0.8), then a (0.2) if a is there (0.8), or b (0.2).
    const t = titles(p("a", "b", "c", "d"));
    expect(t.a).toBeCloseTo(0.64);
    expect(t.c).toBeCloseTo(0.8 * 0.2);
    expect(t.b).toBeCloseTo(0.2 * 0.8);
    expect(t.d).toBeCloseTo(0.2 * 0.2);
  });
  it("always adds up to 100%, and gives a bye a free round", () => {
    const slots: Slot[] = [...p("a"), "bye", ...p("b", "c", "d", "e", "f"), "bye"];
    const chances = titleChances(slots, [], ordered);
    expect(chances.reduce((s, c) => s + c.title, 0)).toBeCloseTo(1);
    expect(chances.find((c) => c.player === "a")!.reach[1]).toBe(1);
  });
  it("leaves the rest to a player not known yet", () => {
    const t = titles([...p("a"), "unknown", ...p("b", "c")]);
    expect(t.a).toBeCloseTo(0.64);
    expect(sum(t)).toBeLessThan(1);
  });
  it("follows the results", () => {
    const t = titles(p("a", "b", "c", "d"), [{ round: 0, a: "a", b: "b", winner: "b" }]);
    expect(t).toMatchObject({ a: 0 });
    expect(t.b).toBeCloseTo(0.8);
    expect(sum(t)).toBeCloseTo(1);
    expect(titles(p("a", "b"), [{ round: 0, a: "a", b: "b", winner: "b" }])).toEqual({ a: 0, b: 1 });
  });
  it("knows a player in the next round won, when that result is missing", () => {
    const t = titles(p("a", "b", "c", "d"), [{ round: 1, a: "b", b: "c", winner: null }]);
    expect(t).toMatchObject({ a: 0, d: 0 });
    expect(t.b).toBeCloseTo(0.8);
  });
  it("names the likeliest exit", () => {
    const slots = p("a", "b", "c", "d");
    const exits = likelyExits(slots, titleChances(slots, [], ordered), ordered);
    expect(exits.get("b")).toMatchObject({ player: "a", round: 0 });
    expect(exits.get("c")).toMatchObject({ player: "a", round: 1 });
    expect(exits.get("c")!.chance).toBeCloseTo(0.8 * 0.8 * 0.8);
  });
  it("refuses a draw that is not a power of two", () => {
    expect(() => titleChances(p("a", "b", "c"), [], even)).toThrow();
  });
});

describe("late changes", () => {
  it("names a qualifier and replaces someone who withdrew", () => {
    expect(applyChanges([...p("a"), "unknown"], [{ round: 0, a: "q", b: "a", winner: null }])).toEqual(p("a", "q"));
    expect(applyChanges(p("a", "b"), [{ round: 0, a: "a", b: "lucky", winner: null }])).toEqual(p("a", "lucky"));
  });
  it("gives a lucky loser the bye of the seed who withdrew", () => {
    const slots: Slot[] = [...p("seed"), "bye", ...p("a", "b")];
    expect(applyChanges(slots, [{ round: 1, a: "a", b: "lucky", winner: null }])).toEqual([...p("lucky"), "bye", ...p("a", "b")]);
  });
});

describe("rounds", () => {
  it("counts from the first round of this draw", () => {
    expect([roundIndex("Round 1", 5), roundIndex("Quarterfinal", 5), roundIndex("Final", 5), roundIndex("Final", 7)]).toEqual([0, 2, 4, 6]);
    expect(roundIndex("Round robin", 5)).toBeNull();
    expect([roundName(0, 5), roundName(0, 5, 3), roundName(2, 5)]).toEqual(["Round 1", "Round 3", "Quarterfinal"]);
  });
});

// The fields of a real response (read 2026-12-31) with made-up values.
const person = (id: number) => ({ id, name: `Player ${String.fromCharCode(64 + id)}`, countryAcr: "ESP", seed: id === 1 ? "1" : "q" });
const row = (roundId: number, draw: number, one: number | null, two: number | null, over = {}) => ({
  roundId, draw, result: "", player1Id: one, player2Id: two, player1: one && person(one), player2: two && person(two), best_of: "3", tournamentId: 900, ...over,
});
const bye = (draw: number, id: number) => row(4, draw, id, null, { isBye: true, player1Id: undefined, player2Id: undefined });
const body = { singles: [row(5, 1, 1, 2, { result: "6-3 6-4" }), row(4, 2, 2, 3), bye(1, 1), row(4, 3, 4, 5), row(4, 4, 6, null)], qualifying: [] };

describe("reading a draw", () => {
  it("puts players, byes and gaps in their places", () => {
    expect(parseDraw(body)!.map((s) => (typeof s === "string" ? s : s.id))).toEqual(["1", "bye", "2", "3", "4", "5", "6", "unknown"]);
  });
  it("refuses a draw with a match missing", () => {
    expect(parseDraw({ singles: body.singles.slice(0, 4) })).toBeNull();
    expect(parseDraw({ singles: [] })).toBeNull();
    expect(parseDraw({})).toBeNull();
  });
  it("asks with the full name and the season the event belongs to", () => {
    expect(drawPath("WTA", "Example Open - Springfield", "2026-12-28")).toBe("/tennis/v2/tournament/wta/Example%20Open%20-%20Springfield/2027/draws");
    expect(drawPath("ATP", "X", "2027-01-18")).toContain("/2027/");
  });
});

describe("the request limit", () => {
  const now = new Date("2027-01-10T12:00:00Z");
  const event = (id: string, over: Partial<PlannedEvent> = {}): PlannedEvent => ({ id, level: "tour", slots: null, requests: 0, fetchedAt: null, matches: [], started: false, ...over });
  const ids = (events: PlannedEvent[], left = 50) => planDraws(events, now, left).map((e) => e.id);
  it("asks for slams first, and never for team events", () => {
    expect(ids([event("small"), event("slam", { level: "slam" }), event("cup", { level: "team" }), event("finals", { level: "finals" })])).toEqual(["slam", "small"]);
  });
  it("leaves the matches their requests", () => {
    expect(ids([event("a"), event("b")], 13)).toEqual(["a"]);
    expect(ids([event("a")], 12)).toEqual([]);
  });
  it("asks once, and again only for someone still missing after the start", () => {
    const gap: Slot[] = [...p("a"), "unknown"];
    expect(ids([event("a", { slots: p("a", "b"), requests: 1, started: true })])).toEqual([]);
    expect(ids([event("a", { slots: gap, requests: 1 })])).toEqual([]);
    expect(ids([event("a", { slots: gap, requests: 1, started: true })])).toEqual(["a"]);
    expect(ids([event("a", { slots: gap, requests: 1, started: true, matches: [{ round: 0, a: "a", b: "q", winner: null }] })])).toEqual([]);
    expect(ids([event("a", { requests: 4 })])).toEqual([]);
    expect(ids([event("a", { requests: 1, fetchedAt: new Date("2027-01-10T06:00:00Z") })])).toEqual([]);
  });
});

describe("from draw to page", () => {
  const now = new Date();
  const answer = (async () => new Response(JSON.stringify({ singles: [row(4, 1, 1, 2), row(4, 2, 3, 4)] }))) as typeof fetch;
  const locked = () => testDb.select().from(schema.titleChances).orderBy(schema.titleChances.round);
  beforeEach(async () => {
    await emptyTables();
    await testDb.delete(schema.matchFetches);
    await testDb.insert(schema.players).values(["A", "B", "C", "D"].map((l) => ({ id: `wta-${l}`, tour: "WTA" as const, name: `Player ${l}`, short: l, country: "ESP" })));
    const rating = (id: string, elo: number) => ({
      playerId: id, asOf: "2026-12-01", overall: elo, hard: elo, clay: elo, grass: elo, overallMatches: 50, hardMatches: 50, clayMatches: 50, grassMatches: 50,
    });
    await testDb.insert(schema.ratings).values([rating("wta-A", 2000), rating("wta-B", 1700), rating("wta-C", 1800), rating("wta-D", 1700)]);
    await testDb.insert(schema.tournaments).values({ id: "t", tour: "WTA", name: "Example Open", sourceName: "Example Open - Springfield", surface: "hard", startsOn: now.toISOString().slice(0, 10) });
    await testDb.insert(schema.matches).values([
      { id: "m1", tournamentId: "t", round: "Semifinal", bestOf: 3, playerA: "wta-A", playerB: "wta-B" },
      { id: "m2", tournamentId: "t", round: "Semifinal", bestOf: 3, playerA: "wta-C", playerB: "wta-D" },
    ]);
  });

  it("fetches a draw once, counts the request and writes the first chances", async () => {
    expect(await syncTitles("key", now, answer)).toMatchObject({ requests: 1, locked: 1, problems: [] });
    expect(await syncTitles("key", now, answer)).toMatchObject({ requests: 0, locked: 0 });
    expect(await testDb.select().from(schema.matchFetches)).toMatchObject([{ kind: "draw", requests: 1, ok: true }]);
    const [first] = await locked();
    expect(sum(first.chances)).toBeCloseTo(1);
    const [event] = await readTitles(now);
    expect(event.chances[0].player).toBe("wta-A");
  });

  it("writes each round once, from the results before it", async () => {
    await syncTitles("key", now, answer);
    const [before] = await locked();
    await testDb.update(schema.matches).set({ status: "finished", winner: "b" });
    await testDb.update(schema.ratings).set({ overall: 1500 });
    await syncTitles("key", now, answer);
    const [first, second] = await locked();
    expect(first).toEqual(before);
    expect(second).toMatchObject({ round: 1, chances: { "wta-A": 0, "wta-C": 0 } });
    expect(second.chances["wta-B"]).toBeCloseTo(0.5);
  });

  it("survives a failed request", async () => {
    const down = (async () => new Response("", { status: 500 })) as typeof fetch;
    const report = await syncTitles("key", now, down);
    expect(report.requests).toBe(1);
    expect(report.problems).toHaveLength(1);
    expect(await readTitles(now)).toEqual([]);
  });
});

describe("the practice draw", () => {
  it("adds up to 100% on both tours", () => {
    expect(practiceTitles.map((e) => e.draws.map((d) => d.tour))).toEqual([["ATP", "WTA"], ["ATP", "WTA"]]);
    for (const d of practiceTitles.flatMap((e) => e.draws)) {
      expect(d.rows).toHaveLength(128);
      expect(d.rows.reduce((s, r) => s + r.title, 0)).toBeCloseTo(1, 2);
    }
  });
  it("has the same 32 players left as the practice day and shows no later result", () => {
    const ids = practiceDay.matches.flatMap((m) => [m.a.id, m.b.id]).sort();
    const [now, start] = practiceTitles;
    expect(now.draws.flatMap((d) => d.rows.filter((r) => !r.out).map((r) => r.player.id)).sort()).toEqual(ids);
    expect(now.draws.every((d) => d.round === "Round 3")).toBe(true);
    expect(start.draws.every((d) => d.round === "Round 1" && d.rows.every((r) => !r.out && r.start === undefined))).toBe(true);
  });
  it("fills the match board for a test version without giving away the practice day", () => {
    const { board, now } = practiceBoard(new Date("2027-01-05T20:00:00Z"));
    const on = (by: number) => boardFor(board.rows, { day: shiftDay("2027-01-05", by), timeZone: "Asia/Kolkata" }).flatMap((g) => g.rows);
    expect(on(-1)).toHaveLength(64);
    expect(on(-1).every((r) => r.winner && r.round === "Round 2")).toBe(true);
    expect(on(0)).toHaveLength(32);
    expect(on(0).every((r) => r.winner === null && r.sets.length === 0 && r.startsAt! > now)).toBe(true);
    // The practice day picks up where round 2 left off.
    const winners = on(-1).map((r) => r[r.winner!].id).sort();
    expect(winners).toEqual(on(0).flatMap((r) => [r.a.id, r.b.id]).sort());
  });
});

it("rebuilds a finished draw from its results", () => {
  const m = (round: string, winner: string, loser: string) => ({ round, winner: { id: winner }, loser: { id: loser } }) as ArchiveMatch;
  const list = [m("F", "a", "c"), m("SF", "a", "b"), m("SF", "c", "d"), m("QF", "b", "e")];
  expect(rebuildDraw(list)!.slots).toEqual([...p("a"), "bye", ...p("b", "e", "c"), "bye", ...p("d"), "bye"]);
  expect(rebuildDraw([list[0], list[1], list[3]])).toBeNull();
});

it("never shows a false 0% or 100%", () => {
  expect([0.004, 0.499, 0.997, 1].map(chanceText)).toEqual(["<1%", "50%", "99%", "100%"]);
  expect(asPercent(0.004)).toBe(1);
});
