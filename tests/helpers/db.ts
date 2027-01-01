import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@/db/schema";

/** A real Postgres in memory, with the site's own migrations. Each test file gets its own. */
const client = new PGlite();
export const testDb = drizzle(client, { schema });

for (const file of readdirSync("drizzle").filter((name) => name.endsWith(".sql")).sort()) {
  await client.exec(readFileSync(`drizzle/${file}`, "utf8"));
}

export const emptyTables = () =>
  client.exec("truncate what_if_picks, users, sessions, accounts, verifications, rate_limits, fan_profiles, picks, follows, daily_eight, match_previews, past_results, predictions, ratings, matches, tournaments, player_ids, players cascade");

const hours = (n: number) => new Date(Date.now() + n * 3_600_000);

/** Adds a match with a locked prediction. `inHours` below zero means it has started. */
export async function addMatch(id: string, options: { chanceA?: number; inHours?: number | null; day?: string; position?: number; winner?: "a" | "b"; status?: (typeof schema.matchStatus.enumValues)[number]; sets?: schema.SetScore[]; tournament?: string; slam?: boolean; prediction?: boolean } = {}) {
  const { chanceA = 60, inHours = 5, day, position = 1, winner, tournament = "Test Open", slam = false, prediction = true } = options;
  const [a, b, t] = [`${id}-a`, `${id}-b`, `t-${tournament}`];
  await testDb.insert(schema.players).values([
    { id: a, tour: "WTA", name: `${id} First`, short: `${id}A` },
    { id: b, tour: "WTA", name: `${id} Second`, short: `${id}B` },
  ]);
  await testDb.insert(schema.tournaments).values({ id: t, tour: "WTA", name: tournament, surface: "hard", grandSlam: slam, startsOn: "2027-01-18" }).onConflictDoNothing();
  await testDb.insert(schema.matches).values({
    id,
    tournamentId: t,
    round: "Round 3",
    bestOf: 3,
    playerA: a,
    playerB: b,
    startsAt: inHours === null ? null : hours(inHours),
    status: options.status ?? (winner ? "finished" : "scheduled"),
    winner,
    sets: options.sets ?? (winner ? [{ a: 6, b: 4 }, { a: 6, b: 4 }] : []),
  });
  if (prediction) await testDb.insert(schema.predictions).values({ matchId: id, chanceA, why: "Because." });
  if (day) await testDb.insert(schema.dailyEight).values({ day, position, matchId: id });
}

export async function addFan(id: string, options: { guest?: boolean; fanName?: string; onLeaderboard?: boolean } = {}) {
  await testDb.insert(schema.users).values({ id, name: "", email: `${id}@example.com`, isAnonymous: options.guest ?? false });
  if (options.fanName) await testDb.insert(schema.fanProfiles).values({ userId: id, fanName: options.fanName, onLeaderboard: options.onLeaderboard ?? true });
}

export const addPick = (userId: string, matchId: string, side: "a" | "b", day: string) => testDb.insert(schema.picks).values({ userId, matchId, side, day });
