import { sql } from "drizzle-orm";
import type { Take } from "../lib/preview/check";
import type { MatchStats } from "../lib/preview/facts";
import { boolean, check, date, index, integer, jsonb, pgEnum, pgTable, primaryKey, real, text, timestamp } from "drizzle-orm/pg-core";

/**
 * The tables every feature shares. Times are UTC. Each feature adds its own tables
 * here and generates its own migration with `npm run db:generate`.
 */
export const tour = pgEnum("tour", ["ATP", "WTA"]);
export const surface = pgEnum("surface", ["hard", "clay", "grass"]);
export const side = pgEnum("side", ["a", "b"]);
export const matchStatus = pgEnum("match_status", ["scheduled", "in_progress", "finished", "retired", "defaulted", "walkover", "cancelled"]);

/** One set, from player a's side. `tiebreak` is the loser's points in it. */
export interface SetScore {
  a: number;
  b: number;
  tiebreak?: number;
}

const utc = (name: string) => timestamp(name, { withTimezone: true });

export const players = pgTable("players", {
  /** Tour and Sackmann number, such as `wta-216347`. */
  id: text("id").primaryKey(),
  tour: tour("tour").notNull(),
  name: text("name").notNull(),
  short: text("short").notNull(),
  country: text("country"),
  bornOn: date("born_on"),
});

/** Each source numbers players its own way. This is the one place that matches them. */
export const playerIds = pgTable(
  "player_ids",
  {
    source: text("source").notNull(),
    sourceId: text("source_id").notNull(),
    playerId: text("player_id").notNull().references(() => players.id),
  },
  (t) => [primaryKey({ columns: [t.source, t.sourceId] }), index().on(t.playerId)],
);

export const tournaments = pgTable("tournaments", {
  id: text("id").primaryKey(),
  tour: tour("tour").notNull(),
  name: text("name").notNull(),
  city: text("city"),
  surface: surface("surface").notNull(),
  grandSlam: boolean("grand_slam").notNull().default(false),
  /** "tour" covers 250s and 500s, which the schedule source does not tell apart. */
  level: text("level", { enum: ["slam", "finals", "masters", "team", "tour"] }).notNull().default("tour"),
  startsOn: date("starts_on").notNull(),
  endsOn: date("ends_on"),
});

export const matches = pgTable(
  "matches",
  {
    /** Tour, tournament, round and both players, so it is the same from schedule to result. */
    id: text("id").primaryKey(),
    tournamentId: text("tournament_id").notNull().references(() => tournaments.id),
    round: text("round").notNull(),
    bestOf: integer("best_of").notNull(),
    playerA: text("player_a").notNull().references(() => players.id),
    playerB: text("player_b").notNull().references(() => players.id),
    seedA: integer("seed_a"),
    seedB: integer("seed_b"),
    /** The earliest the match could start, or null while the time is not set. Picks lock then. */
    startsAt: utc("starts_at"),
    status: matchStatus("status").notNull().default("scheduled"),
    winner: side("winner"),
    sets: jsonb("sets").$type<SetScore[]>().notNull().default([]),
    updatedAt: utc("updated_at").notNull().defaultNow(),
  },
  (t) => [index().on(t.startsAt), index().on(t.tournamentId), check("best_of_3_or_5", sql`${t.bestOf} in (3, 5)`)],
);

/** Every run against the Tennis API, so a day stays inside its request limit. */
export const matchFetches = pgTable(
  "match_fetches",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    at: utc("at").notNull().defaultNow(),
    requests: integer("requests").notNull(),
    kind: text("kind", { enum: ["schedule", "results", "live"] }).notNull(),
    ok: boolean("ok").notNull(),
  },
  (t) => [index().on(t.at)],
);

/** Written once, before the match, and never changed: this is the public model record. */
export const predictions = pgTable(
  "predictions",
  {
    matchId: text("match_id").primaryKey().references(() => matches.id),
    chanceA: integer("chance_a").notNull(),
    why: text("why").notNull(),
    lockedAt: utc("locked_at").notNull().defaultNow(),
  },
  (t) => [check("chance_from_1_to_99", sql`${t.chanceA} between 1 and 99`)],
);

/** Each player's latest ratings. ATP and WTA are separate scales. */
export const ratings = pgTable("ratings", {
  playerId: text("player_id").primaryKey().references(() => players.id),
  asOf: date("as_of").notNull(),
  lastPlayed: date("last_played"),
  /** The ranking at that tournament. */
  rank: integer("rank"),
  overall: real("overall").notNull(),
  hard: real("hard").notNull(),
  clay: real("clay").notNull(),
  grass: real("grass").notNull(),
  overallMatches: integer("overall_matches").notNull(),
  hardMatches: integer("hard_matches").notNull(),
  clayMatches: integer("clay_matches").notNull(),
  grassMatches: integer("grass_matches").notNull(),
});

export const eraKind = pgEnum("era_kind", ["peak", "season"]);

/** Players at one point in their careers, for What If. The rules are on `EraRow` in src/lib/ratings.ts. */
export const playerEras = pgTable(
  "player_eras",
  {
    /** Such as `atp-103819-peak` or `atp-103819-2017`. */
    id: text("id").primaryKey(),
    playerId: text("player_id").notNull().references(() => players.id),
    kind: eraKind("kind").notNull(),
    season: integer("season"),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on").notNull(),
    wins: integer("wins").notNull(),
    losses: integer("losses").notNull(),
    overall: real("overall").notNull(),
    hard: real("hard").notNull(),
    clay: real("clay").notNull(),
    grass: real("grass").notNull(),
  },
  (t) => [index().on(t.playerId)],
);

/** The same eight for every fan. Position 1 is the match of the day. */
export const dailyEight = pgTable(
  "daily_eight",
  {
    day: date("day").notNull(),
    position: integer("position").notNull(),
    matchId: text("match_id").notNull().references(() => matches.id),
  },
  (t) => [primaryKey({ columns: [t.day, t.position] })],
);

/** One preview per match, written once. The stats are stored with the text that was checked against them. */
export const matchPreviews = pgTable("match_previews", {
  matchId: text("match_id").primaryKey().references(() => matches.id),
  stats: jsonb("stats").$type<MatchStats>().notNull(),
  take: jsonb("take").$type<Take>().notNull(),
  /** `ai`, or `plain` when the text was built from the stats without AI. */
  source: text("source").$type<"ai" | "plain">().notNull(),
  model: text("model"),
  /** What the AI calls cost in US dollars, rejected attempts included. Adds up to the month's spending. */
  costUsd: real("cost_usd").notNull().default(0),
  createdAt: utc("created_at").notNull().defaultNow(),
});
