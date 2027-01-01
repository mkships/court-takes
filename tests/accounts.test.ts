import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fanProfiles, follows, picks, sessions, users, whatIfPicks } from "@/db/schema";
import { readClaim, signClaim } from "@/lib/account/claim";
import { expireGuests } from "@/lib/account/expire";
import { fanNameProblem } from "@/lib/account/fan-name";
import { moveGuest } from "@/lib/account/merge";
import { saveProfile } from "@/lib/account/profile";
import { findPlayers, writeFollow } from "@/lib/follows/server";
import { writePick } from "@/lib/takes/save";
import { writeCall } from "@/lib/what-if/save";
import { players } from "@/db/schema";
import { addFan, addMatch, addPick, emptyTables, testDb } from "./helpers/db";

vi.mock("@/db", async () => ({ db: () => testDb }));
vi.mock("@/lib/account/session", () => ({ currentFan: async () => undefined }));

const DAY = "2027-01-22";
const picksOf = async (userId: string) =>
  Object.fromEntries((await testDb.select().from(picks).where(eq(picks.userId, userId))).map((row) => [row.matchId, row.side]));

beforeEach(async () => {
  process.env.BETTER_AUTH_SECRET = "a-test-secret-that-is-long-enough";
  await emptyTables();
});

describe("saving a pick", () => {
  beforeEach(() => addFan("fan"));

  it("saves, changes and takes back a pick on an open match", async () => {
    await addMatch("m1", { day: DAY });
    expect(await writePick("fan", "m1", "a")).toEqual({ ok: true });
    await writePick("fan", "m1", "b");
    expect(await picksOf("fan")).toEqual({ m1: "b" });
    await writePick("fan", "m1", null);
    expect(await picksOf("fan")).toEqual({});
  });

  it("refuses to add, change or take back a pick once the match could have started", async () => {
    await addMatch("m1", { day: DAY, inHours: -0.01 });
    await addPick("fan", "m1", "a", DAY);
    expect(await writePick("fan", "m1", "b")).toEqual({ ok: false, reason: "locked" });
    expect(await writePick("fan", "m1", null)).toEqual({ ok: false, reason: "locked" });
    expect(await picksOf("fan")).toEqual({ m1: "a" });
  });

  it("stays open while the start time is not known, until the match is under way", async () => {
    await addMatch("m1", { day: DAY, inHours: null });
    await addMatch("m2", { day: DAY, position: 2, inHours: null, status: "in_progress" });
    expect(await writePick("fan", "m1", "a")).toEqual({ ok: true });
    expect(await writePick("fan", "m2", "a")).toEqual({ ok: false, reason: "locked" });
  });

  it("refuses a match with no locked prediction, and one it has never heard of", async () => {
    await addMatch("m1", { day: DAY, prediction: false });
    expect(await writePick("fan", "m1", "a")).toEqual({ ok: false, reason: "unavailable" });
    expect(await writePick("fan", "nope", "a")).toEqual({ ok: false, reason: "unavailable" });
  });

  it("gives a match outside the eight the day it is played on", async () => {
    await addMatch("today", { day: DAY, inHours: 5 });
    await addMatch("tomorrow", { day: "2027-01-23", inHours: 29 });
    await addMatch("extra", { inHours: 26 });
    await writePick("fan", "extra", "a");
    const [row] = await testDb.select().from(picks);
    expect(row.day).toBe("2027-01-23");
  });
});

describe("signing in with picks made as a guest", () => {
  beforeEach(async () => {
    await addFan("guest", { guest: true });
    await addFan("account");
    await addMatch("done", { day: DAY, winner: "a", inHours: -5 });
    await addMatch("open", { day: DAY, position: 2 });
    await addPick("guest", "done", "a", DAY);
    await addPick("guest", "open", "a", DAY);
    await testDb.insert(follows).values({ userId: "guest", playerId: "open-a" });
  });

  it("moves everything into a new account and removes the guest", async () => {
    await moveGuest("guest", "account");
    expect(await picksOf("account")).toEqual({ done: "a", open: "a" });
    expect(await testDb.select().from(follows)).toMatchObject([{ userId: "account", playerId: "open-a" }]);
    expect(await testDb.select().from(users).where(eq(users.id, "guest"))).toEqual([]);
  });

  it("moves only open picks into an account that is already in use", async () => {
    await saveProfile("account", "netcord", true);
    await moveGuest("guest", "account");
    expect(await picksOf("account")).toEqual({ open: "a" });
  });

  it("keeps the account's own pick where both picked", async () => {
    await addPick("account", "open", "b", DAY);
    await moveGuest("guest", "account");
    expect(await picksOf("account")).toEqual({ open: "b" });
  });

  it("does nothing the second time, and never moves a real account", async () => {
    await moveGuest("guest", "account");
    await moveGuest("guest", "account");
    expect(await picksOf("account")).toEqual({ done: "a", open: "a" });
    await addFan("other");
    await moveGuest("account", "other");
    expect(await picksOf("other")).toEqual({});
  });
});

describe("What If calls", () => {
  const side = (id: string, era: string, short = id) => ({
    player: { id, tour: "ATP" as const, name: short, short, eras: [] },
    era: { id: `${id}-${era}`, label: era, ratings: { overall: 2000, hard: 2000, clay: 2000, grass: 2000 } },
  });
  const [borg, nadal] = [side("atp-1", "peak"), side("atp-2", "2013")];
  const calls = () => testDb.select().from(whatIfPicks);

  beforeEach(async () => {
    await addFan("guest", { guest: true });
    await addFan("account");
    await testDb.insert(players).values(["atp-1", "atp-2"].map((id) => ({ id, tour: "ATP" as const, name: id, short: id })));
  });

  it("keeps the first call on a match, whichever way round and however long it is", async () => {
    await writeCall("guest", { a: nadal, b: borg, surface: "clay", bestOf: 5, take: "a" });
    await writeCall("guest", { a: borg, b: nadal, surface: "clay", bestOf: 3, take: "a" });
    await writeCall("guest", { a: borg, b: nadal, surface: "grass", bestOf: 5, take: "a" });
    expect(await calls()).toMatchObject([
      { playerA: "atp-1", eraA: "peak", playerB: "atp-2", eraB: "2013", surface: "clay", bestOf: 5, side: "b" },
      { surface: "grass", side: "a" },
    ]);
  });

  it("move with a guest who signs in, and never count twice", async () => {
    await writeCall("account", { a: borg, b: nadal, surface: "clay", bestOf: 5, take: "a" });
    await writeCall("guest", { a: borg, b: nadal, surface: "clay", bestOf: 5, take: "b" });
    await writeCall("guest", { a: borg, b: nadal, surface: "hard", bestOf: 5, take: "b" });
    await moveGuest("guest", "account");
    expect(await calls()).toMatchObject([{ userId: "account", surface: "clay", side: "a" }, { userId: "account", surface: "hard", side: "b" }]);
  });

  it("outlive a guest without saying who it was, and go with a deleted account", async () => {
    await addFan("active", { guest: true });
    await testDb.insert(sessions).values({ id: "s", userId: "active", token: "t", expiresAt: new Date(Date.now() + 60_000) });
    for (const fan of ["guest", "active", "account"]) await writeCall(fan, { a: borg, b: nadal, surface: "clay", bestOf: 5, take: "a" });
    expect(await expireGuests()).toBe(1);
    expect((await calls()).map((c) => c.userId).sort()).toEqual(["account", "active", null]);
    await testDb.delete(users).where(eq(users.id, "account"));
    expect(await calls()).toHaveLength(2);
  });
});

describe("the guest claim in a sign-in email", () => {
  it("works only for the address it was made for, whatever its case", () => {
    const claim = signClaim("guest", "Fan@example.com");
    expect(readClaim(claim, "fan@example.com")).toBe("guest");
    expect(readClaim(claim, "someone@example.com")).toBeUndefined();
    expect(readClaim(claim.replace("guest", "other"), "fan@example.com")).toBeUndefined();
    expect(readClaim("nonsense", "fan@example.com")).toBeUndefined();
  });
});

describe("fan names", () => {
  it("accepts simple names and refuses the rest", () => {
    expect(fanNameProblem("baseline_mk")).toBeUndefined();
    for (const name of ["ab", "a".repeat(21), "two words", "naïve", "Admin", "You"]) expect(fanNameProblem(name)).toBeDefined();
  });

  it("are unique, whatever their case, and can be kept or changed", async () => {
    await addFan("one");
    await addFan("two");
    expect(await saveProfile("one", "Netcord", true)).toBeUndefined();
    expect(await saveProfile("two", "netcord", true)).toBe("That name is taken. Try another.");
    expect(await saveProfile("one", "netcord", false)).toBeUndefined();
    expect(await testDb.select().from(fanProfiles)).toMatchObject([{ userId: "one", fanName: "netcord", onLeaderboard: false }]);
  });
});

describe("following", () => {
  beforeEach(async () => {
    await addFan("fan");
    await testDb.insert(players).values([
      { id: "wta-1", tour: "WTA", name: "Iga Świątek", short: "Świątek" },
      { id: "atp-1", tour: "ATP", name: "Hubert Hurkacz", short: "Hurkacz" },
      { id: "wta-2", tour: "WTA", name: "Magda Łinette", short: "Łinette" },
    ]);
  });

  it("follows and unfollows, and following twice is fine", async () => {
    await writeFollow("fan", "wta-1", true);
    await writeFollow("fan", "wta-1", true);
    expect(await testDb.select().from(follows)).toHaveLength(1);
    await writeFollow("fan", "wta-1", false);
    expect(await testDb.select().from(follows)).toHaveLength(0);
  });

  it("finds players without their accents, and treats a wildcard as text", async () => {
    const names = async (query: string) => (await findPlayers(query)).map((row) => row.short);
    expect(await names("swiatek")).toEqual(["Świątek"]);
    expect(await names("ŚWIĄ")).toEqual(["Świątek"]);
    expect(await names("linet")).toEqual(["Łinette"]);
    expect(await names("%%")).toEqual([]);
    expect(await names("h")).toEqual([]);
  });
});
