/** Puts the players and ratings in src/data into the database. Safe to run again. */
import { readFileSync } from "node:fs";
import { getTableColumns, sql, type SQL } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import type { PgTable } from "drizzle-orm/pg-core";
import * as t from "../src/db/schema.ts";
import type { EraRow, PlayerRow, RatingRow } from "../src/lib/ratings.ts";

if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL first. See .env.example.");
const db = drizzle(process.env.DATABASE_URL);
const read = (name: string) => JSON.parse(readFileSync(new URL(`../src/data/${name}.json`, import.meta.url), "utf8"));

const players: PlayerRow[] = read("players");
const eras: EraRow[] = read("eras");
const { asOf, players: ratings }: { asOf: string; players: RatingRow[] } = read("ratings");

await db.transaction(async (tx) => {
  async function upsert<T extends PgTable>(table: T, key: keyof T["_"]["columns"] & string, rows: T["$inferInsert"][]) {
    const columns = getTableColumns(table);
    const set = Object.fromEntries(
      Object.entries(columns).filter(([name]) => name !== key).map(([name, c]) => [name, sql.raw(`excluded."${c.name}"`)]),
    ) as Record<string, SQL>;
    for (let i = 0; i < rows.length; i += 1000) {
      // Drizzle cannot type a generic table's columns, so the row types are checked where this is called.
      await tx.insert(table).values(rows.slice(i, i + 1000) as never).onConflictDoUpdate({ target: columns[key] as never, set: set as never });
    }
    console.log(`${rows.length} rows`);
  }

  await upsert(t.players, "id", players);
  await tx.insert(t.playerIds).values(players.map((p) => ({ source: p.id.includes("-tml-") ? "tennismylife" : "sackmann", sourceId: p.id, playerId: p.id }))).onConflictDoNothing();
  await upsert(t.playerEras, "id", eras);
  await upsert(
    t.ratings,
    "playerId",
    ratings.map((r) => ({
      playerId: r.playerId, asOf, lastPlayed: r.lastPlayed, rank: r.rank,
      overall: r.overall.elo, hard: r.hard.elo, clay: r.clay.elo, grass: r.grass.elo,
      overallMatches: r.overall.matches, hardMatches: r.hard.matches, clayMatches: r.clay.matches, grassMatches: r.grass.matches,
    })),
  );
});
await db.$client.end();
