import { existsSync, readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";
import { matchPreviews, pastResults, ratings } from "@/db/schema";
import { listedPages } from "@/lib/search/pages";
import { addMatch, emptyTables, testDb } from "./helpers/db";

vi.mock("@/db", () => ({ db: () => testDb }));
vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));

beforeEach(async () => {
  await emptyTables();
  vi.unstubAllEnvs();
  vi.stubEnv("DATABASE_URL", "test");
});

const paths = async () => (await listedPages()).map((p) => p.path);

it("lists only pages that exist and may be in search", async () => {
  vi.stubEnv("DATABASE_URL", "");
  for (const path of await paths()) {
    const file = `src/app${path.replace(/^\/players\/(atp|wta)\/\w+$/, "/players/[tour]/[list]").replace(/\/$/, "")}/page.tsx`;
    expect(existsSync(file), file).toBe(true);
    expect(readFileSync(file, "utf8"), file).not.toMatch(/robots: \{ index: false \}/);
  }
});

it("adds recaps with a result, previews that stand and players with a rating", async () => {
  const preview = (matchId: string) => testDb.insert(matchPreviews).values({ matchId, stats: {}, take: {}, source: "plain" } as unknown as typeof matchPreviews.$inferInsert);
  await addMatch("done", { day: "2027-01-01", winner: "a", inHours: -5 });
  await addMatch("next", { day: "2027-01-02" });
  await addMatch("off", { status: "cancelled" });
  await Promise.all([preview("done"), preview("off")]);
  await testDb.insert(ratings).values({ playerId: "done-a", asOf: "2027-01-01", overall: 1, hard: 1, clay: 1, grass: 1, overallMatches: 1, hardMatches: 1, clayMatches: 1, grassMatches: 1 });

  const found = await paths();
  expect(found.filter((p) => /^\/(recap|match|player|h2h)\//.test(p))).toEqual(["/recap/2027-01-01", "/match/done", "/player/done-a"]);
});

it("lists a rivalry once, by its canonical address", async () => {
  await addMatch("m", {});
  const row = (tour: "ATP" | "WTA", winner: string, loser: string, position: number) => ({
    source: "archive", position, tour, season: 1968, startsOn: "1968-05-01", playedOn: "1968-05-01", tournamentId: "t", event: "Paris", level: "slam", round: "F", surface: "clay",
    bestOf: 3, score: "6-4 6-4", walkover: false, winner, winnerName: winner, loser, loserName: loser,
  }) as typeof pastResults.$inferInsert;
  await testDb.insert(pastResults).values([row("WTA", "m-b", "m-a", 0), row("WTA", "m-b", "m-a", 1), row("ATP", "x", "y", 0)]);
  expect((await paths()).filter((p) => p.startsWith("/h2h/"))).toEqual(["/h2h/m-a/m-b"]);
});
