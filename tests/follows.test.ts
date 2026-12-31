import { describe, expect, it } from "vitest";
import { lastOf, nextOf, soon, takeOut } from "@/lib/follows/board";
import { boardFor, type BoardRow } from "@/lib/matches/board";

const NOW = Date.parse("2027-01-22T10:00:00Z");
const at = (hours: number) => new Date(NOW + hours * 3_600_000).toISOString();
const player = (id: string) => ({ id, name: `${id} name`, short: id });
const row = (id: string, a: string, b: string, more: Partial<BoardRow> = {}): BoardRow => ({
  id,
  tour: "ATP",
  event: { id: "e", name: "Open", level: "tour", surface: "hard" },
  round: "Final",
  startsAt: at(2),
  status: "scheduled",
  winner: null,
  sets: [],
  a: player(a),
  b: player(b),
  chanceA: null,
  why: null,
  preview: false,
  ...more,
});

describe("followed players", () => {
  const rows = [
    row("later", "ann", "bob", { startsAt: at(30) }),
    row("untimed", "ann", "cat", { startsAt: null }),
    row("next", "dan", "ann", { startsAt: at(3) }),
    row("old", "ann", "eve", { startsAt: at(-40), status: "finished", winner: "a" }),
    row("newer", "eve", "ann", { startsAt: at(-20), status: "finished", winner: "a" }),
    row("moved", "ann", "fay", { startsAt: at(-9) }),
    row("others", "gus", "hal"),
  ];

  it("finds the next match, and one under way before it", () => {
    expect(nextOf(rows, "ann", NOW)?.id).toBe("next");
    expect(nextOf([...rows, row("on", "ann", "ivy", { startsAt: at(-1), status: "in_progress" })], "ann", NOW)?.id).toBe("on");
    expect(nextOf(rows, "eve", NOW)).toBeUndefined();
  });

  it("finds the newest result", () => {
    expect(lastOf(rows, "ann")?.id).toBe("newer");
    expect(lastOf(rows, "dan")).toBeUndefined();
  });

  it("lists a day's matches once, even when both players are followed", () => {
    expect(soon(rows, ["dan", "ann"], NOW).map(({ row, player, opponent }) => [row.id, player.id, opponent.id])).toEqual([["next", "dan", "ann"]]);
  });

  it("moves their matches out of the events without losing or repeating any", () => {
    const groups = boardFor(rows, { day: "2027-01-22", timeZone: "UTC" });
    const out = takeOut(groups, ["ann"]);
    expect(out.mine.map((r) => r.id)).toEqual(["moved", "next"]);
    expect(out.groups.flatMap((g) => g.rows.map((r) => r.id))).toEqual(["others"]);
    expect(takeOut(groups, []).groups).toEqual(groups);
    expect(takeOut(groups, ["ann", "gus"]).groups).toEqual([]);
  });
});
