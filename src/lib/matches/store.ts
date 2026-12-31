import "server-only";
import { and, eq, gt, gte, inArray, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { dailyEight, matches, matchFetches, playerIds, players, tournaments } from "@/db/schema";
import { findPlayer, nameKey, shortName, type Known } from "./names";
import type { MatchStore } from "./sync";
import type { Tour } from "@/lib/types";
import type { FetchedMatch, FetchedPlayer } from "./types";

const SOURCE = "tennis-api";
const DAY = 86_400_000;
const NEUTRAL = new Set(["RUS", "BLR"]);

const a = alias(players, "a");
const b = alias(players, "b");

/** ATP and WTA may reuse a number, so the tour is part of the source id. */
export const sourceId = (tour: Tour, p: FetchedPlayer) => `${tour.toLowerCase()}-${p.id}`;

/** Finds our ids for the API's players, by `sourceId`. Adds the ones who are not in the archive. */
export async function resolvePlayers(list: { tour: Tour; player: FetchedPlayer }[]): Promise<{ ours: Map<string, string>; problems: string[] }> {
  const problems: string[] = [];
  const wanted = new Map(list.map((w) => [sourceId(w.tour, w.player), w] as const));
  const found = await db()
    .select()
    .from(playerIds)
    .where(and(eq(playerIds.source, SOURCE), inArray(playerIds.sourceId, [...wanted.keys()])));
  const ours = new Map(found.map((r) => [r.sourceId, r.playerId]));

  for (const tour of ["ATP", "WTA"] as const) {
    const missing = [...wanted].filter(([id, w]) => w.tour === tour && !ours.has(id));
    if (missing.length === 0) continue;
    const known = new Map<string, Known[]>();
    const everyone = await db().select({ id: players.id, name: players.name, country: players.country }).from(players).where(eq(players.tour, tour));
    if (everyone.length === 0) {
      // Without the archive everyone would look new, and their ratings would never be found.
      problems.push(`No ${tour} players are loaded yet, so ${tour} matches were not saved.`);
      continue;
    }
    for (const p of everyone) known.set(nameKey(p.name), [...(known.get(nameKey(p.name)) ?? []), p]);

    const added: (typeof players.$inferInsert)[] = [];
    const links: (typeof playerIds.$inferInsert)[] = [];
    for (const [id, { player }] of missing) {
      const match = findPlayer(known, player.name, player.country);
      if (match === "unclear") {
        problems.push(`More than one ${tour} player is called ${player.name}. Add ${id} to player_ids by hand.`);
        continue;
      }
      const playerId = match?.id ?? `${tour.toLowerCase()}-api-${player.id}`;
      if (!match) {
        added.push({
          id: playerId,
          tour,
          name: player.name,
          short: shortName(player.name),
          country: player.country && !NEUTRAL.has(player.country) ? player.country : null,
        });
        problems.push(`${player.name} (${tour}) is not in the archive, so they were added without a rating.`);
      }
      links.push({ source: SOURCE, sourceId: id, playerId });
      ours.set(id, playerId);
    }
    if (added.length > 0) await db().insert(players).values(added).onConflictDoNothing();
    if (links.length > 0) await db().insert(playerIds).values(links).onConflictDoNothing();
  }
  return { ours, problems };
}

/** Our ids for the API's players on one tour, by `sourceId`. Unlike `resolvePlayers`, it adds nobody: those we can't place are left out. */
export async function linkPlayers(tour: Tour, list: FetchedPlayer[]): Promise<Map<string, string>> {
  const ids = list.map((p) => sourceId(tour, p));
  const [held, everyone] = await Promise.all([
    db().select().from(playerIds).where(and(eq(playerIds.source, SOURCE), inArray(playerIds.sourceId, ids))),
    db().select({ id: players.id, name: players.name, country: players.country }).from(players).where(eq(players.tour, tour)),
  ]);
  const ours = new Map(held.map((r) => [r.sourceId, r.playerId]));
  const known = new Map<string, Known[]>();
  for (const p of everyone) known.set(nameKey(p.name), [...(known.get(nameKey(p.name)) ?? []), p]);
  for (const p of list) {
    const id = sourceId(tour, p);
    const match = ours.has(id) ? null : findPlayer(known, p.name, p.country);
    if (match && match !== "unclear") ours.set(id, match.id);
  }
  return ours;
}

export const matchStore: MatchStore = {
  async recent(now) {
    const since = new Date(now.getTime() - 3 * DAY);
    const rows = await db()
      .select({ m: matches, t: tournaments, a, b, eight: sql<boolean>`exists (select 1 from ${dailyEight} where ${dailyEight.matchId} = ${matches.id})` })
      .from(matches)
      .innerJoin(tournaments, eq(tournaments.id, matches.tournamentId))
      .innerJoin(a, eq(a.id, matches.playerA))
      .innerJoin(b, eq(b.id, matches.playerB))
      .where(
        or(
          gte(matches.startsAt, since),
          // A match can leave the schedule and be called cancelled hours before its result arrives. Without
          // it here, the result could not be turned to the sides we stored.
          and(isNull(matches.startsAt), or(eq(matches.status, "scheduled"), gte(matches.updatedAt, since))),
        ),
      );
    return rows.map(({ m, t, a, b, eight }) => ({
      id: m.id,
      tour: t.tour,
      tournament: { id: t.id, name: t.name, sourceName: t.sourceName ?? t.name, country: t.country, level: t.level, surface: t.surface, startsOn: t.startsOn },
      round: m.round,
      bestOf: m.bestOf === 5 ? 5 : 3,
      startsAt: m.startsAt?.toISOString() ?? null,
      a: { id: a.id, name: a.name, country: a.country, seed: m.seedA },
      b: { id: b.id, name: b.name, country: b.country, seed: m.seedB },
      status: m.status,
      winner: m.winner,
      sets: m.sets,
      updatedAt: m.updatedAt.toISOString(),
      eight,
    }));
  },

  async resolve(list) {
    if (list.length === 0) return { matches: [], problems: [] };
    const { ours, problems } = await resolvePlayers(list.flatMap((m) => [m.a, m.b].map((player) => ({ tour: m.tour, player }))));
    const idOf = (m: FetchedMatch, p: FetchedPlayer) => ours.get(sourceId(m.tour, p));
    const placed = list.flatMap((m) => {
      const [pa, pb] = [idOf(m, m.a), idOf(m, m.b)];
      return pa && pb && pa !== pb ? [{ ...m, a: { ...m.a, id: pa }, b: { ...m.b, id: pb } }] : [];
    });
    return { matches: placed, problems };
  },

  async save(list) {
    const events = new Map(list.map((m) => [m.tournament.id, { ...m.tournament, tour: m.tour, grandSlam: m.tournament.level === "slam" }]));
    await db().transaction(async (tx) => {
      await tx
        .insert(tournaments)
        .values([...events.values()])
        .onConflictDoUpdate({
          target: tournaments.id,
          set: { name: sql`excluded.name`, sourceName: sql`excluded.source_name`, country: sql`coalesce(excluded.country, ${tournaments.country})`, surface: sql`excluded.surface`, level: sql`excluded.level`, grandSlam: sql`excluded.grand_slam` },
        });
      await tx
        .insert(matches)
        .values(
          list.map((m) => ({
            id: m.id,
            tournamentId: m.tournament.id,
            round: m.round,
            bestOf: m.bestOf,
            playerA: m.a.id,
            playerB: m.b.id,
            seedA: m.a.seed,
            seedB: m.b.seed,
            startsAt: m.startsAt ? new Date(m.startsAt) : null,
            status: m.status,
            winner: m.winner,
            sets: m.sets,
            updatedAt: new Date(m.updatedAt),
          })),
        )
        .onConflictDoUpdate({
          target: matches.id,
          // Sides stay as first stored: picks and predictions depend on them.
          set: {
            round: sql`excluded.round`,
            seedA: sql`excluded.seed_a`,
            seedB: sql`excluded.seed_b`,
            startsAt: sql`excluded.starts_at`,
            status: sql`excluded.status`,
            winner: sql`excluded.winner`,
            sets: sql`excluded.sets`,
            updatedAt: sql`excluded.updated_at`,
          },
        });
    });
  },

  async state(now) {
    const last = (kind: string) => sql<string | null>`max(${matchFetches.at}) filter (where ${matchFetches.kind} = ${kind} and ${matchFetches.ok})`;
    const date = (at?: string | null) => (at ? new Date(at) : null);
    const [row] = await db()
      .select({
        used: sql<number>`coalesce(sum(${matchFetches.requests}) filter (where ${matchFetches.at} > ${new Date(now.getTime() - DAY).toISOString()}::timestamptz), 0)::int`,
        schedule: last("schedule"),
        results: last("results"),
      })
      .from(matchFetches)
      .where(gt(matchFetches.at, new Date(now.getTime() - 7 * DAY)));
    return { usedLastDay: row?.used ?? 0, lastScheduleAt: date(row?.schedule), lastResultsAt: date(row?.results) };
  },

  async record(entry) {
    await db().insert(matchFetches).values(entry);
  },
};
