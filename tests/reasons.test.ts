import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { picks } from "@/db/schema";
import { moveGuest } from "@/lib/account/merge";
import { disagreement, topReasons } from "@/lib/takes/reasons";
import { writePick } from "@/lib/takes/save";
import { fanReasons, takesSince } from "@/lib/takes/server";
import { addFan, addMatch, emptyTables, testDb } from "./helpers/db";

vi.mock("@/db", async () => ({ db: () => testDb }));

const DAY = "2027-01-22";
const saved = async (userId: string) => (await testDb.select({ side: picks.side, reason: picks.reason }).from(picks).where(eq(picks.userId, userId)))[0];

beforeEach(emptyTables);

describe("a reason on a pick", () => {
  beforeEach(async () => {
    await addMatch("open", { day: DAY });
    await addFan("u1");
  });

  it("is saved with the pick and shown with it", async () => {
    await writePick("u1", "open", "a", "form");
    expect(await saved("u1")).toEqual({ side: "a", reason: "form" });
    expect((await takesSince("u1", DAY))[0].reason).toBe("form");
  });

  it("goes when the pick changes sides without a new one", async () => {
    await writePick("u1", "open", "a", "form");
    await writePick("u1", "open", "b");
    expect(await saved("u1")).toEqual({ side: "b", reason: null });
  });

  it("cannot be added once the match could have started", async () => {
    await addMatch("started", { day: DAY, position: 2, inHours: -1 });
    expect(await writePick("u1", "started", "a", "gut")).toEqual({ ok: false, reason: "locked" });
  });

  it("moves with a guest into an account that is already in use", async () => {
    await addFan("guest", { guest: true });
    await addFan("member", { fanName: "member" });
    await writePick("guest", "open", "b", "serve");
    await moveGuest("guest", "member");
    expect(await saved("member")).toEqual({ side: "b", reason: "serve" });
  });
});

describe("reasons on each side", () => {
  it("counts reasons for each side, only once picks are locked", async () => {
    await addMatch("done", { day: DAY, inHours: -3, winner: "a" });
    await addMatch("open", { day: DAY, position: 2 });
    for (const [fan, side, reason] of [["u1", "a", "form"], ["u2", "a", "form"], ["u3", "b", "gut"], ["u4", "b", null]] as const) {
      await addFan(fan);
      for (const matchId of ["done", "open"]) await testDb.insert(picks).values({ userId: fan, matchId, side, reason, day: DAY });
    }
    expect(await fanReasons(["done", "open"])).toEqual({ done: { a: { form: 2 }, b: { gut: 1 } } });
  });

  it("ranks reasons and leaves out the rest", () => {
    expect(topReasons({ gut: 1, serve: 5, form: 3, surface: 1 }, 2)).toEqual([{ reason: "serve", share: 50 }, { reason: "form", share: 30 }]);
    expect(topReasons({})).toEqual([]);
  });

  it("says what each side points to", () => {
    const match = { a: { id: "1", name: "Tommy Paul", short: "Paul" }, b: { id: "2", name: "Ben Shelton", short: "Shelton" } };
    expect(disagreement(match, { a: { history: 3 }, b: { serve: 2 } })).toBe("Fans on Paul point to past meetings. Fans on Shelton point to serve.");
    expect(disagreement(match, { a: { form: 3 }, b: { form: 2 } })).toBe("Both sides point to form.");
    expect(disagreement(match, { a: { form: 3 }, b: {} })).toBeUndefined();
    expect(disagreement(match, { a: { form: 3 }, b: { serve: 2, gut: 2 } })).toBeUndefined();
  });
});
