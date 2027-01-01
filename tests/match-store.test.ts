import { eq } from "drizzle-orm";
import { beforeEach, expect, it, vi } from "vitest";
import { matches, playerIds } from "@/db/schema";
import { matchStore } from "@/lib/matches/store";
import { syncMatches } from "@/lib/matches/sync";
import { addMatch, emptyTables, testDb } from "./helpers/db";

vi.mock("@/db", async () => ({ db: () => testDb }));

const ID = "wta-900-8-10-20";
const reply = (body: unknown) => new Response(JSON.stringify(body));

beforeEach(emptyTables);

it("scores a Daily Eight match from a look-up, and counts the request", async () => {
  await addMatch(ID, { inHours: -2, day: "2027-01-01" });
  await addMatch("wta-900-8-30-40", { inHours: -2 });
  // Side a is player 20, and the API lists player 10 first.
  await testDb.insert(playerIds).values([
    { source: "tennis-api", sourceId: "wta-20", playerId: `${ID}-a` },
    { source: "tennis-api", sourceId: "wta-10", playerId: `${ID}-b` },
  ]);
  const now = new Date();
  await matchStore.record({ kind: "schedule", requests: 1, ok: true, at: now });
  await matchStore.record({ kind: "results", requests: 1, ok: true, at: now });
  const asked: string[] = [];
  const report = await syncMatches(matchStore, "key", now, async (url) => {
    asked.push(new URL(String(url)).pathname);
    if (String(url).includes("/live")) return reply({ results: [] });
    return reply({ liveResult: { score: "4-6 6-3 6-7", status: "Ended", winnerId: 20 }, player1: { id: 10, name: "Player Ten" }, player2: { id: 20, name: "Player Twenty" } });
  });
  expect(asked).toEqual(["/tennis/v2/matches/10-20-900-8", "/tennis/v2/extend/api/events/live"]);
  expect(report).toMatchObject({ requests: 2, saved: 1, problems: [] });
  const [m] = await testDb.select().from(matches).where(eq(matches.id, ID));
  expect(m).toMatchObject({ status: "finished", winner: "a", sets: [{ a: 6, b: 4 }, { a: 3, b: 6 }, { a: 7, b: 6 }], playerA: `${ID}-a` });
  expect(await matchStore.state(now)).toEqual({ usedLastDay: 4, lastScheduleAt: now, lastResultsAt: now });
});

it("asks the results list who won once the look-up has an official result", async () => {
  await addMatch(ID, { inHours: -3, day: "2027-01-01" });
  await testDb.insert(playerIds).values([
    { source: "tennis-api", sourceId: "wta-20", playerId: `${ID}-a` },
    { source: "tennis-api", sourceId: "wta-10", playerId: `${ID}-b` },
  ]);
  const now = new Date();
  await matchStore.record({ kind: "schedule", requests: 1, ok: true, at: now });
  await matchStore.record({ kind: "results", requests: 1, ok: true, at: now });
  const [ten, twenty] = [{ id: 10, name: "Player Ten" }, { id: 20, name: "Player Twenty" }];
  const event = { id: 900, name: "Example Open", rankId: 2, courtId: 1, date: "2026-12-28T00:00:00.000Z" };
  const report = await syncMatches(matchStore, "key", now, async (url) => {
    const { host, pathname } = new URL(String(url));
    if (host === "tenisscore.com") return new Response("", { status: 403 });
    if (pathname.endsWith("/live")) return reply({ results: [] });
    // The look-up lists player 10 first, though the score is from player 20's side.
    if (pathname.includes("/matches/")) return reply({ result: "6-4 6-3", player1: ten, player2: twenty });
    return reply({ data: [{ roundId: 8, date: now.toISOString(), tournament: event, result: "6-4 6-3", result_type: "completed", best_of: "3", player1: twenty, player2: ten }], hasNextPage: false });
  });
  expect(report).toMatchObject({ requests: 3, saved: 1, backup: 0 });
  const [m] = await testDb.select().from(matches).where(eq(matches.id, ID));
  expect(m).toMatchObject({ status: "finished", winner: "a", sets: [{ a: 6, b: 4 }, { a: 6, b: 3 }] });
});
