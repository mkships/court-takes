import { describe, expect, it } from "vitest";
import { blank, call, countCalls, decodeCalls, encodeCalls, fill, firstOf, partsOf, sidesOf, toCall, type Calls } from "@/lib/draw/bracket";
import { drawCard } from "@/lib/draw/card";
import { practiceDraw } from "@/lib/draw/load";
import { modelDraw, reachOf, slotsOf } from "@/lib/draw/model";
import { fromShareDay, shareDay } from "@/lib/draw/share";
import { after, scoreDraw } from "@/lib/draw/score";
import { fitting } from "@/lib/draw/store";
import { boldCalls, reaches } from "@/lib/draw/takes";
import type { Slot } from "@/lib/titles/chances";

const four: Slot[] = ["a", "b", "c", "d"].map((player) => ({ player }));
const top = () => 0.8;
const draw = practiceDraw.draws[0];
const slots = slotsOf(draw);

describe("calling a draw", () => {
  it("moves a winner on, and clears them from later rounds when the call changes", () => {
    let calls = call(call(blank(four), 0, 0), 1, 2);
    expect(sidesOf(4, calls, 2)).toEqual([0, 2]);
    calls = call(calls, 2, 0);
    expect(calls).toEqual([0, 2, 0]);
    expect(call(calls, 0, 1)).toEqual([1, 2, null]);
    // The other half keeps its champion.
    expect(call(call(calls, 2, 2), 0, 1)).toEqual([1, 2, 2]);
  });
  it("turns down someone who isn't in the match", () => {
    expect(call(blank(four), 2, 0)).toEqual([null, null, null]);
    expect(call(blank(four), 0, 3)).toEqual([null, null, null]);
  });
  it("keeps the fan's calls when it fills the rest", () => {
    expect(fill(call(blank(four), 0, 1), top)).toEqual([1, 2, 1]);
  });
  it("gives a bye a free round and doesn't count it", () => {
    const byes: Slot[] = [{ player: "a" }, "bye", { player: "c" }, "unknown"];
    expect(blank(byes)).toEqual([0, null, null]);
    expect(toCall(byes)).toBe(2);
    expect(countCalls(byes, fill(blank(byes), top))).toEqual({ made: 2, of: 2 });
    expect(call(blank(byes), 1, 3)).toEqual([0, 3, null]);
  });
  it.each([16, 32, 64, 128])("puts every match of a draw of %i in one part", (places) => {
    const all = partsOf(places).flat(2);
    expect(all.length).toBe(places - 1);
    expect(new Set(all).size).toBe(places - 1);
    for (const part of partsOf(places).slice(0, places / 16)) {
      const ids = new Set(part.flat());
      const calls = fill(blank(Array.from({ length: places }, (_, i) => ({ player: String(i) }))), top);
      // Everyone in a later round of a part comes from the round before it in the same part.
      for (const m of part.slice(1).flat()) for (const side of sidesOf(places, calls, m)) expect([...ids].some((x) => x < m && calls[x] === side)).toBe(true);
    }
  });
  it("drops saved calls that no longer fit", () => {
    expect(fitting(four, [0, 2, 3])).toEqual([0, 2, null]);
    expect(fitting(four, [0])).toEqual([null, null, null]);
  });
});

describe("a shared draw", () => {
  it("comes back the same, in a short link", () => {
    const calls = call(modelDraw(draw), 0, 1);
    const full = fill(calls, () => 0.3);
    const code = encodeCalls(full)!;
    expect(code.length).toBe(22);
    expect(decodeCalls(slots, code)).toEqual(full);
    expect(encodeCalls(blank(slots))).toBeNull();
  });
  it("turns down a link that was cut short or changed", () => {
    expect(decodeCalls(slots, "abc")).toBeNull();
    expect(decodeCalls(slots, "!".repeat(22))).toBeNull();
    expect(drawCard(practiceDraw, draw, "abc")).toBeNull();
  });
  it("names the last four", () => {
    const card = drawCard(practiceDraw, draw, encodeCalls(draw.results)!);
    expect(card).toMatchObject({ kind: "draw", champion: { short: "Alcaraz" }, others: [{ short: "Djokovic" }, { short: "Zverev" }, { short: "Sinner" }] });
  });
  it("keeps the event and tour in the address", () => {
    expect(fromShareDay(shareDay("practice", "WTA"))).toEqual({ event: "practice", tour: "WTA" });
    expect(fromShareDay("2027-01-01")).toBeNull();
  });
});

describe("points for a draw", () => {
  const model: Calls = [0, 2, 0];
  it("doubles every round, and pays half as much again for a Hot Take", () => {
    expect(scoreDraw(four, [0, 2, 0], model, [0, 2, 0])).toEqual({ points: 40, right: 3, played: 3, most: 40 });
    expect(scoreDraw(four, [1, 2, 1], model, [1, 2, 1])).toEqual({ points: 15 + 10 + 30, right: 3, played: 3, most: 55 });
  });
  it("knows what can still be won", () => {
    expect(scoreDraw(four, [0, 2, 0], model, [1, null, null])).toEqual({ points: 0, right: 0, played: 1, most: 10 });
  });
  it("is worth the same in every round of a slam", () => {
    const score = (rounds: number) => scoreDraw(slots, draw.results, draw.results, after(draw.results, rounds)).points;
    expect([1, 2, 3, 4, 5, 6, 7].map(score)).toEqual([640, 1280, 1920, 2560, 3200, 3840, 4480]);
  });
});

describe("the practice draw", () => {
  it.each(practiceDraw.draws)("is complete and keeps its result secret: $tour", (d) => {
    expect(d.places.length).toBe(128);
    d.results.forEach((w, m) => expect(sidesOf(128, d.results, m)).toContain(w));
    const seed = (i: number) => (d.places[i] as { seed?: number }).seed;
    expect([seed(0), seed(127)]).toEqual([1, 2]);
  });
  it("gives each place a chance that adds up to one winner a match", () => {
    const reach = reachOf(draw);
    expect(reach.reduce((s, r) => s + r[6], 0)).toBeCloseTo(1);
    expect(reach.reduce((s, r) => s + r[0], 0)).toBeCloseTo(64);
  });
  it("lists the furthest call for each player CourtTake has out", () => {
    const model = modelDraw(draw);
    expect(boldCalls(slots, model, model, reachOf(draw))).toEqual([]);
    const calls = fill(call(blank(slots), 0, 1), (a) => (a === 1 ? 1 : 0.6));
    const bold = boldCalls(slots, calls, model, reachOf(draw));
    expect(bold[0]).toMatchObject({ place: 1, match: 126, points: 960 });
    expect(bold.filter((b) => b.place === 1).length).toBe(1);
  });
  it("says what a win means", () => {
    expect([0, firstOf(128, 3), firstOf(128, 4), firstOf(128, 5), 126].map((m) => reaches(128, m))).toEqual(["in round 2", "in the quarterfinals", "in the semifinals", "in the final", "champion"]);
  });
});
