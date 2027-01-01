import { sql } from "drizzle-orm";
import type { Take } from "../lib/preview/check";
import type { MatchStats } from "../lib/preview/facts";
import type { Slot } from "../lib/titles/chances";
import { boolean, check, date, index, integer, jsonb, pgEnum, pgTable, primaryKey, real, smallint, text, timestamp, uniqueIndex, bigint } from "drizzle-orm/pg-core";
import { REASON_KEYS } from "../lib/takes/reasons.ts";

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
  /** The Tennis API's full name, which its draw address needs. */
  sourceName: text("source_name"),
  city: text("city"),
  /** Where it is played, as a three-letter code. Null until the source says so. */
  country: text("country"),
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
    kind: text("kind", { enum: ["schedule", "results", "live", "match", "draw", "ranking"] }).notNull(),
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

/** The official singles rankings, as last published. Each tour's rows are replaced together once a week. */
export const rankings = pgTable(
  "rankings",
  {
    /** The source's id with the tour in front, as in `player_ids`. */
    sourceId: text("source_id").primaryKey(),
    tour: tour("tour").notNull(),
    position: integer("position").notNull(),
    points: integer("points").notNull(),
    /** As the source writes them, for players we have no page for. */
    name: text("name").notNull(),
    country: text("country"),
    playerId: text("player_id").references(() => players.id),
    /** The Monday they were published. */
    asOf: date("as_of").notNull(),
    /** The position in the list before. Null for a newcomer, and in the first list we hold. */
    before: integer("before"),
  },
  (t) => [index().on(t.tour, t.position), index().on(t.playerId)],
);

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

/** What one player did on serve in a match. Null where nobody recorded it. */
const serving = (side: "w" | "l") => ({
  aces: smallint(`${side}_aces`),
  doubleFaults: smallint(`${side}_double_faults`),
  points: smallint(`${side}_serve_points`),
  firstIn: smallint(`${side}_first_in`),
  firstWon: smallint(`${side}_first_won`),
  secondWon: smallint(`${side}_second_won`),
  breaksFaced: smallint(`${side}_breaks_faced`),
  breaksSaved: smallint(`${side}_breaks_saved`),
});
const [w, l] = [serving("w"), serving("l")];

/**
 * Every tour-level singles result since 1968, for form, meetings and serve numbers. The job in
 * src/lib/results/update.ts fills it and replaces rows as sources change, so never store a row's id.
 * Names are kept because older players are not all in `players`.
 */
export const pastResults = pgTable(
  "past_results",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    source: text("source", { enum: ["archive", "tennismylife"] }).notNull(),
    tour: tour("tour").notNull(),
    season: smallint("season").notNull(),
    /** The event's first day. */
    startsOn: date("starts_on").notNull(),
    /** The day it was played. The archive has no match dates, so there it is the event's first day. */
    playedOn: date("played_on").notNull(),
    /** Puts matches with the same `playedOn` in the order they were played. */
    position: integer("position").notNull(),
    tournamentId: text("tournament_id").notNull(),
    /** As the source writes it. Show it through `eventName`. */
    event: text("event").notNull(),
    level: text("level", { enum: ["slam", "finals", "masters", "team", "tour"] }).notNull(),
    /** The archive's codes: R128, R64, R32, R16, QF, SF, F, RR for groups, BR for a bronze match. */
    round: text("round").notNull(),
    /** Null for carpet and where it is unknown. */
    surface: surface("surface"),
    bestOf: smallint("best_of").notNull(),
    winner: text("winner").notNull(),
    winnerName: text("winner_name").notNull(),
    winnerRank: smallint("winner_rank"),
    loser: text("loser").notNull(),
    loserName: text("loser_name").notNull(),
    loserRank: smallint("loser_rank"),
    /** From the winner's side, such as "6-4 7-6(5)" or "6-3 2-0 RET". */
    score: text("score").notNull(),
    walkover: boolean("walkover").notNull(),
    winnerAces: w.aces, winnerDoubleFaults: w.doubleFaults, winnerServePoints: w.points, winnerFirstIn: w.firstIn,
    winnerFirstWon: w.firstWon, winnerSecondWon: w.secondWon, winnerBreaksFaced: w.breaksFaced, winnerBreaksSaved: w.breaksSaved,
    loserAces: l.aces, loserDoubleFaults: l.doubleFaults, loserServePoints: l.points, loserFirstIn: l.firstIn,
    loserFirstWon: l.firstWon, loserSecondWon: l.secondWon, loserBreaksFaced: l.breaksFaced, loserBreaksSaved: l.breaksSaved,
  },
  (t) => [index().on(t.winner), index().on(t.loser), index().on(t.tour, t.season)],
);

/** A knockout draw: every place in it, from top to bottom. */
export const draws = pgTable("draws", {
  tournamentId: text("tournament_id").primaryKey().references(() => tournaments.id),
  /** Null when the API had no draw yet. */
  slots: jsonb("slots").$type<Slot[]>(),
  requests: integer("requests").notNull(),
  fetchedAt: utc("fetched_at").notNull(),
});

/** Title chances as a round began, from 0 to 1 by player id. Written once a round and never changed. */
export const titleChances = pgTable(
  "title_chances",
  {
    tournamentId: text("tournament_id").notNull().references(() => tournaments.id),
    /** Counts from 0, the first round of the draw. */
    round: integer("round").notNull(),
    chances: jsonb("chances").$type<Record<string, number>>().notNull(),
    lockedAt: utc("locked_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.tournamentId, t.round] })],
);

/** One preview per match, written again only if a new ranking list makes its text wrong. The stats are stored with the text that was checked against them. */
export const matchPreviews = pgTable("match_previews", {
  matchId: text("match_id").primaryKey().references(() => matches.id),
  stats: jsonb("stats").$type<MatchStats>().notNull(),
  take: jsonb("take").$type<Take>().notNull(),
  /** `ai`, or `plain` when the text was built from the stats without AI. */
  source: text("source").$type<"ai" | "plain">().notNull(),
  model: text("model"),
  /** What the AI calls cost in US dollars, rejected attempts and earlier versions included. Adds up to the month's spending. */
  costUsd: real("cost_usd").notNull().default(0),
  createdAt: utc("created_at").notNull().defaultNow(),
});

/**
 * Accounts. The first five tables belong to Better Auth, so their property names must stay
 * as they are. A guest is a user with `isAnonymous` set, made at their first pick or follow.
 */
export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** Guests get a made-up address. Never show this to other fans. */
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  isAnonymous: boolean("is_anonymous").notNull().default(false),
  createdAt: utc("created_at").notNull().defaultNow(),
  updatedAt: utc("updated_at").notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    expiresAt: utc("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: utc("created_at").notNull().defaultNow(),
    updatedAt: utc("updated_at").notNull().defaultNow(),
  },
  (t) => [index().on(t.userId)],
);

export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: utc("access_token_expires_at"),
    refreshTokenExpiresAt: utc("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: utc("created_at").notNull().defaultNow(),
    updatedAt: utc("updated_at").notNull().defaultNow(),
  },
  (t) => [index().on(t.userId)],
);

export const verifications = pgTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: utc("expires_at").notNull(),
    createdAt: utc("created_at").notNull().defaultNow(),
    updatedAt: utc("updated_at").notNull().defaultNow(),
  },
  (t) => [index().on(t.identifier)],
);

export const rateLimits = pgTable("rate_limits", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/** What other fans see. Guests have none, and a fan without one is not on the leaderboard. */
export const fanProfiles = pgTable(
  "fan_profiles",
  {
    userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
    fanName: text("fan_name").notNull(),
    onLeaderboard: boolean("on_leaderboard").notNull().default(true),
    createdAt: utc("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("fan_profiles_name_any_case").on(sql`lower(${t.fanName})`)],
);

/** My Takes. Results and points are never stored: `settle` in src/lib/scoring.ts works them out. */
export const picks = pgTable(
  "picks",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    matchId: text("match_id").notNull().references(() => matches.id),
    side: side("side").notNull(),
    /** Why the fan picked that side. Changing the side clears it. */
    reason: text("reason", { enum: REASON_KEYS }),
    /** The Daily Takes day the match belongs to, which the streak counts. */
    day: date("day").notNull(),
    createdAt: utc("created_at").notNull().defaultNow(),
    updatedAt: utc("updated_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.matchId] }), index().on(t.matchId), index().on(t.userId, t.day)],
);

export const follows = pgTable(
  "follows",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    playerId: text("player_id").notNull().references(() => players.id),
    createdAt: utc("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.playerId] }), index().on(t.playerId)],
);

/**
 * A fan's first call on a What If match, made before the page showed anything about it. Only the
 * facts of the pick, and nothing from the ratings. The two sides are stored in the order of their
 * era ids, so a match is the same whichever way round it was set up.
 */
export const whatIfPicks = pgTable(
  "what_if_picks",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    /** Null once a guest has expired. Their pick stays, without them. */
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    playerA: text("player_a").notNull().references(() => players.id),
    /** Which stretch of the career: `peak`, `now` or a season such as `2017`. */
    eraA: text("era_a").notNull(),
    playerB: text("player_b").notNull().references(() => players.id),
    eraB: text("era_b").notNull(),
    surface: surface("surface").notNull(),
    bestOf: smallint("best_of").notNull(),
    side: side("side").notNull(),
    createdAt: utc("created_at").notNull().defaultNow(),
  },
  (t) => [
    // The length is left out: it is the same question on the same court.
    uniqueIndex("what_if_picks_once_per_fan").on(t.userId, t.playerA, t.eraA, t.playerB, t.eraB, t.surface),
    index().on(t.playerA, t.playerB, t.surface),
  ],
);
