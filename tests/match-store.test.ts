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
