import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dailyEight, matches, players } from "@/db/schema";
import { needBackup, readBackup } from "@/lib/matches/backup";
import { sameName } from "@/lib/matches/names";
import { matchStore } from "@/lib/matches/store";
import { syncMatches } from "@/lib/matches/sync";
import type { FetchedMatch } from "@/lib/matches/types";
import { addMatch, emptyTables, testDb } from "./helpers/db";

vi.mock("@/db", async () => ({ db: () => testDb }));

const START = "2027-01-01T02:00:00Z";
const player = (name: string) => ({ id: name, name, country: null, seed: null });
const match = (over: Partial<FetchedMatch> = {}) =>
  ({ id: "m", tour: "WTA", startsAt: START, status: "scheduled", bestOf: 3, a: player("Ana Example"), b: player("Bea Sample Lopez"), ...over }) as FetchedMatch;
// The fields of a real row (read 2026-12-31) with made-up values.
const row = (over = {}) => ({
  id: 1, c: "WTA", t: "WTA United Cup", g: "f", bo: 3, h: "2027-01-01T02:30:00Z", est: "final", gan: 2,
  j: [{ n: "Sample B.", k: 5 }, { n: "Ana Example", p: "ESP", k: 6 }],
  m: { s: [1, 2], g: [[7, 3, 6], [6, 6, 7]], tbp: [[7, 4], null, [5, 7]] },
  ...over,
});

describe("the backup for scores", () => {
  it("turns the score to our sides", () => {
    expect(readBackup([row()], match())).toEqual({ winner: "a", sets: [{ a: 6, b: 7, tiebreak: 4 }, { a: 6, b: 3 }, { a: 7, b: 6, tiebreak: 5 }] });
  });

  it("takes only a confirmed, complete score of the same match", () => {
    for (const over of [
      { est: "final_no_confirmado" }, { fin: "retired" }, { gan: 1 }, { gan: undefined }, { g: "m" }, { h: "2026-12-30T02:00:00Z" }, { h: undefined }, { m: {} },
      { m: { g: [[0, 4], [0, 6]] } }, { j: [{ n: "Sample C." }, { n: "Ana Example" }] }, { j: [{ n: "Sample / Other" }, { n: "Ana Example" }] },
    ])
      expect(readBackup([row(over)], match()), JSON.stringify(over)).toBeNull();
    expect(readBackup([row(), row({ id: 2 })], match())).toBeNull();
    expect(readBackup([row()], match({ bestOf: 5 }))).toBeNull();
  });

  it("reads short, longer and accented names", () => {
    expect(sameName("Jil Teichmann", "Teichmann J.")).toBe(true);
    expect(sameName("Paula Badosa", "Paula Badosa Gibert")).toBe(true);
    expect(sameName("Iga Świątek", "Iga Swiatek")).toBe(true);
    expect(sameName("Veronika Kudermetova", "Polina Kudermetova")).toBe(false);
    expect(sameName("Veronika Kudermetova", "Kudermetova P.")).toBe(false);
    expect(sameName("Jil Teichmann", "J.")).toBe(false);
  });

  it("asks once a match should be over and has no score", () => {
    const at = (hours: number, over = {}) => needBackup([match(over)], new Date(Date.parse(START) + hours * 3_600_000)).length;
    expect(at(1)).toBe(0);
    expect(at(2)).toBe(1);
    expect(at(2, { bestOf: 5 })).toBe(0);
    expect(at(13)).toBe(0);
    expect(at(4, { status: "finished" })).toBe(0);
  });
});

describe("a run that needs the backup", () => {
  const ID = "wta-900-8-10-20";
  const now = new Date();
  const theirs = () => row({ h: new Date(now.getTime() - 2 * 3_600_000).toISOString() });

  beforeEach(async () => {
    await emptyTables();
    await addMatch(ID, { inHours: -2, day: "2027-01-01" });
    await testDb.insert(dailyEight).values({ day: "2027-01-02", position: 1, matchId: ID }); // it moved a day
    await testDb.update(players).set({ name: "Ana Example" }).where(eq(players.id, `${ID}-a`));
    await testDb.update(players).set({ name: "Bea Sample" }).where(eq(players.id, `${ID}-b`));
    await matchStore.record({ kind: "schedule", requests: 1, ok: true, at: now });
    await matchStore.record({ kind: "results", requests: 1, ok: true, at: now });
  });

  const sync = async (backup: () => Response, api = () => new Response("", { status: 503 })) => {
    const asked: string[] = [];
    const report = await syncMatches(matchStore, "key", now, async (url) => {
      asked.push(new URL(String(url)).host);
      return String(url).startsWith("https://tenisscore.com/") ? backup() : String(url).includes("/live") ? Response.json({ results: [] }) : api();
    });
    const [m] = await testDb.select().from(matches).where(eq(matches.id, ID));
    return { asked: asked.filter((h) => h === "tenisscore.com").length, looked: asked.length, report, m };
  };

  it("saves the score when the Tennis API is down, with one request", async () => {
    const { asked, looked, report, m } = await sync(() => Response.json({ terminados: [theirs()] }));
    expect(asked).toBe(1);
    expect(looked).toBe(3); // one look-up although the match is in two days' eights, the live list, and the backup
    expect(report).toMatchObject({ requests: 2, saved: 1, backup: 1 });
    expect(m).toMatchObject({ status: "finished", winner: "a", sets: [{ a: 6, b: 7, tiebreak: 4 }, { a: 6, b: 3 }, { a: 7, b: 6, tiebreak: 5 }] });
  });

  it("uses it when the Tennis API answers without a score", async () => {
    const backup = () => Response.json({ terminados: [theirs()] });
    const api = (liveResult: object) => () => Response.json({ liveResult, player1: { id: 10, name: "Ana Example" }, player2: { id: 20, name: "Bea Sample" } });
    expect((await sync(backup, api({ status: "InPlay", score: "6-7 6-3 7-6" }))).report).toMatchObject({ saved: 1, backup: 1, problems: [] });
  });

  it("carries on when the backup is down or has changed", async () => {
    for (const reply of [() => new Response("", { status: 403 }), () => new Response("<html>"), () => Response.json({ other: [] })]) {
      const { report, m } = await sync(reply);
      expect(report).toMatchObject({ saved: 0, backup: 0 });
      expect(report.problems).toHaveLength(2); // the look-up and the backup
      expect(m).toMatchObject({ status: "scheduled", winner: null });
    }
  });
});
