import { describe, expect, it } from "vitest";
import practice from "@/data/practice-day.json";
import { addDays, averageFan, fanShare, isDay, isOver, outcomeOf, practiceDay, summarise, upsetOf, verdict, weekOf, weekRows, type DayMatch, type EightDay } from "@/lib/recap/day";
import { creditByLink } from "@/lib/photos";
import { cardFor, resultHeadline } from "@/lib/share/data";
import { decodePicks, encodePicks } from "@/lib/share/code";
import type { Day, Outcome, Side, Tour } from "@/lib/types";

const won = (winner: Side): Outcome => ({ kind: "completed", winner, score: "6–4, 6–4" });

function match(position: number, chanceA: number, outcome?: Outcome, tour: Tour = "ATP"): DayMatch {
  const player = (side: string) => ({ id: `${tour}-${position}${side}`, name: `Player ${position}${side}`, short: `${position}${side}` });
  return { id: `m${position}`, position, tour, event: "Test Open", round: "Round 1", bestOf: 3, a: player("a"), b: player("b"), chanceA, why: "", inPlay: false, outcome };
}
const day = (...matches: DayMatch[]): EightDay => ({ day: "2027-01-22", event: { name: "Test Open", city: "", surface: "hard", round: "Round 1" }, matches, updatedAt: null });

describe("outcomeOf", () => {
  it("writes the score from the winner's side", () => {
    expect(outcomeOf({ status: "finished", winner: "b", sets: [{ a: 6, b: 7 }, { a: 4, b: 6 }] })).toEqual({ kind: "completed", winner: "b", score: "7–6, 6–4" });
  });
  it("counts only finished sets of a retirement", () => {
    const sets = (sets: { a: number; b: number }[]) => outcomeOf({ status: "retired", winner: "a", sets });
    expect(sets([{ a: 5, b: 4 }])).toMatchObject({ setsCompleted: 0 });
    expect(sets([{ a: 6, b: 5 }])).toMatchObject({ setsCompleted: 0 });
    expect(sets([{ a: 7, b: 6 }, { a: 1, b: 0 }])).toMatchObject({ setsCompleted: 1 });
    expect(sets([{ a: 10, b: 8 }])).toMatchObject({ setsCompleted: 1 });
  });
  it("has none until there is a winner", () => {
    expect(outcomeOf({ status: "in_progress", winner: null, sets: [] })).toBeUndefined();
    expect(outcomeOf({ status: "cancelled", winner: null, sets: [] })).toBeUndefined();
  });
});

describe("a day's summary", () => {
  const upset = match(1, 84, won("b"));
  const favourite = match(2, 70, won("a"));
  const open = match(3, 40);
  const walkover = match(4, 95, { kind: "walkover", winner: "b" });

  it("sets the fan beside the model", () => {
    const s = summarise(day(upset, favourite, open), { m1: "b", m2: "a", m3: "a" });
    expect(s.mine).toEqual({ right: 2, of: 2, points: 313 + 71 });
    expect(s.model).toEqual({ right: 1, of: 2, points: 71 });
    expect(s).toMatchObject({ left: 1, finished: 2, picked: 3, stillToWin: 125 });
    expect(verdict(s)).toBe("You lead by one, with one to play.");
  });
  it("never names a winner that the points would contradict", () => {
    const totals = (mine: [number, number], model: [number, number]) => ({ ...summarise(day(favourite), {}), mine: { right: mine[0], of: 8, points: mine[1] }, model: { right: model[0], of: 8, points: model[1] } });
    expect(verdict(totals([5, 419], [5, 400]))).toBe("Level on right picks, and 19 points ahead.");
    expect(verdict(totals([6, 390], [5, 480]))).toBe("You got one more right than CourtTake AI.");
    expect(verdict(totals([3, 283], [6, 492]))).toBe("CourtTake AI got three more right than you.");
  });
  it("speaks for the model when there are no picks", () => {
    const s = summarise(day(upset, favourite), {});
    expect(s.mine).toBeNull();
    expect(verdict(s)).toBe("CourtTake AI got 1 of 2.");
  });
  it("finds the biggest upset, and never a walkover", () => {
    expect(upsetOf([favourite, upset, walkover])).toMatchObject({ winner: "b", chance: 16 });
    expect(upsetOf([favourite, walkover])).toBeNull();
  });
});

describe("Fan Takes", () => {
  it("stay hidden until enough fans have picked", () => {
    const m = match(1, 60, won("a"));
    expect(fanShare({ m1: { a: 10, b: 9 } }, "m1", "a")).toBeNull();
    expect(fanShare({ m1: { a: 15, b: 5 } }, "m1", "b")).toBe(25);
    expect(averageFan([m, match(2, 60, won("b"))], { m1: { a: 15, b: 5 }, m2: { a: 10, b: 10 } })).toBe(1.3);
    expect(averageFan([m], {})).toBeNull();
  });
});

describe("dates", () => {
  it("runs a week from Monday to Sunday", () => {
    expect(weekOf("2027-01-24")).toEqual(weekOf("2027-01-18"));
    expect(weekOf("2027-01-24")[0]).toBe("2027-01-18");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("rejects days that don't exist", () => {
    expect(isDay("2027-02-30")).toBe(false);
    expect(isDay("2027-2-3")).toBe(false);
    expect(isDay("2028-02-29")).toBe(true);
  });
  it("leaves gaps for days without matches", () => {
    const rows = weekRows(weekOf("2027-01-22"), [day(match(1, 60, won("a")))], {});
    expect(rows.filter((r) => r.model !== null)).toEqual([{ day: "2027-01-22", mine: null, model: 1 }]);
  });
});

describe("share links", () => {
  // Position 2 was called off, so it has no match.
  const d = day(match(1, 84, won("b")), match(3, 70, won("a")));
  it("keeps every pick in its place", () => {
    expect(encodePicks(d, { m1: "b", m3: "a" })).toBe("b-a");
    expect(decodePicks(d, "b-a")).toEqual({ m1: "b", m3: "a" });
  });
  it("refuses links that hold no picks", () => {
    for (const code of ["", "---", "abc", "b".repeat(17), "<b>"]) expect(decodePicks(d, code)).toBeNull();
  });
  it("shows picks first and the result once every match is over", () => {
    expect(cardFor(day(match(1, 84, won("b")), match(2, 70)), "bb")).toMatchObject({ kind: "picks" });
    const card = cardFor(d, "b-b");
    expect(card).toMatchObject({ kind: "result", right: 1, of: 2, points: 313, modelRight: 1 });
    expect(card?.kind === "result" && resultHeadline(card.picks)).toBe("Hot Take landed: 1b over 1a at 16%");
  });
  it("never gives away a practice day's results before they are revealed", () => {
    const today = practice as unknown as Day;
    const hidden = practiceDay(today, false);
    expect(hidden.matches.every((m) => m.outcome === undefined)).toBe(true);
    expect(cardFor(hidden, "aaaaaaaa")).toMatchObject({ kind: "picks", day: "Practice day" });
    expect(cardFor(hidden, "upset")).toBeNull();
    expect(isOver(practiceDay(today, true))).toBe(true);
  });
});

describe("photos on share cards", () => {
  it("need a licence that accepts a link as credit", () => {
    for (const license of ["CC BY-SA 4.0", "CC BY 4.0", "CC0", "Public domain"]) expect(creditByLink({ license })).toBe(true);
    for (const license of ["CC BY-SA 2.0", "CC BY 2.0", "CC BY-SA 3.0"]) expect(creditByLink({ license })).toBe(false);
  });
});
