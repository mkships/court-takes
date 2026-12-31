import { beforeEach, describe, expect, it, vi } from "vitest";
import { adoptPicks, setReason, togglePick } from "@/lib/takes";
import { savePick } from "@/lib/takes/actions";
import { shareOf, stateOf } from "@/lib/today-state";
import type { BoardMatch } from "@/lib/types";

vi.mock("@/lib/takes/actions", () => ({ savePick: vi.fn() }));
const save = vi.mocked(savePick);

let stored = "{}";
vi.stubGlobal("localStorage", { getItem: () => stored, setItem: (_: string, text: string) => (stored = text) });
const picks = () => JSON.parse(stored).picks ?? {};
const reasons = () => JSON.parse(stored).reasons ?? {};
const settled = () => new Promise((done) => setTimeout(done));

beforeEach(() => {
  save.mockReset();
  save.mockResolvedValue({ ok: true });
});

describe("picking", () => {
  it("never sends a practice pick to the server", async () => {
    togglePick({ id: "practice" }, "a");
    await settled();
    expect(picks().practice).toBe("a");
    expect(save).not.toHaveBeenCalled();
  });

  it("saves a real pick, and takes it back", async () => {
    togglePick({ id: "r1", real: true }, "a");
    togglePick({ id: "r1", real: true }, "a");
    await settled();
    expect(save.mock.calls).toEqual([["r1", "a", null], ["r1", null, null]]);
    expect(picks().r1).toBeUndefined();
  });

  it("goes back to the last saved pick when the server refuses", async () => {
    togglePick({ id: "r2", real: true }, "a");
    await settled();
    save.mockResolvedValue({ ok: false, reason: "locked" });
    togglePick({ id: "r2", real: true }, "b");
    expect(picks().r2).toBe("b");
    await settled();
    expect(picks().r2).toBe("a");
  });

  it("takes over saved picks, but not on a match just picked here", async () => {
    togglePick({ id: "r3", real: true }, "b");
    await settled();
    adoptPicks(["r3", "r4"], { r3: "a", r4: "a" }, { r4: "form" });
    expect(picks()).toMatchObject({ r3: "b", r4: "a" });
    expect(reasons()).toEqual({ r4: "form" });
    adoptPicks(["r4"], {}, {});
    expect(picks().r4).toBeUndefined();
    expect(picks().practice).toBe("a");
  });
});

describe("saying why", () => {
  it("sends the reason with the pick, and drops it when the side changes", async () => {
    setReason({ id: "w1", real: true }, "form");
    togglePick({ id: "w1", real: true }, "a");
    setReason({ id: "w1", real: true }, "form");
    expect(reasons().w1).toBe("form");
    togglePick({ id: "w1", real: true }, "b");
    await settled();
    expect(save.mock.calls).toEqual([["w1", "a", null], ["w1", "a", "form"], ["w1", "b", null]]);
    expect(reasons().w1).toBeUndefined();
  });

  it("puts back the last saved pick and reason when the server refuses", async () => {
    togglePick({ id: "w2", real: true }, "a");
    setReason({ id: "w2", real: true }, "serve");
    await settled();
    save.mockResolvedValue({ ok: false, reason: "locked" });
    togglePick({ id: "w2", real: true }, "b");
    await settled();
    expect([picks().w2, reasons().w2]).toEqual(["a", "serve"]);
  });
});

describe("a match on the page", () => {
  const player = { id: "p", name: "P", short: "P" };
  const match = (over: Partial<BoardMatch>): BoardMatch => ({ id: "m", tour: "ATP", round: "Final", bestOf: 3, a: player, b: player, chanceA: 60, why: "", ...over });
  const now = Date.parse("2027-01-20T10:00:00Z");
  const outcome = { kind: "completed", winner: "a", score: "6–4, 6–4" } as const;

  it("locks at its start time, and a practice match only when revealed", () => {
    const state = (over: Partial<BoardMatch>, revealed = false) => stateOf(match(over), { now, revealed });
    expect(state({ real: true })).toBe("open");
    expect(state({ real: true, startsAt: "2027-01-20T10:00:01Z" })).toBe("open");
    expect(state({ real: true, startsAt: "2027-01-20T10:00:00Z" })).toBe("locked");
    expect(state({ real: true, inPlay: true })).toBe("playing");
    expect(state({ real: true, outcome })).toBe("over");
    expect(state({ outcome })).toBe("open");
    expect(state({ outcome }, true)).toBe("over");
  });

  it("shares a real day by its date and its real places", () => {
    const eight = [match({ id: "x", position: 2 }), match({ id: "y", position: 4 })];
    expect(shareOf({ id: "2027-01-20" }, eight, { y: "b" })).toEqual({ day: "2027-01-20", code: "---b" });
    expect(shareOf({ id: "2027-01-20" }, eight, {})).toBeNull();
    expect(shareOf({ id: "p", practice: true }, eight, { x: "a", y: "b" })?.day).toBe("practice");
  });
});
