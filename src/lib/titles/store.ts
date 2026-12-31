import "server-only";
import { and, eq, gte, inArray, ne } from "drizzle-orm";
import { db } from "@/db";
import { draws, matches, players, ratings, titleChances, tournaments } from "@/db/schema";
import type { PlayerRatings } from "@/lib/elo";
import { DAILY_LIMIT } from "@/lib/matches/sync";
import { matchStore, resolvePlayers, sourceId } from "@/lib/matches/store";
import type { MatchPlayer } from "@/lib/types";
import { applyChanges, roundIndex, roundsIn, type DrawMatch, type Slot } from "./chances";
import { fetchDraw } from "./fetch";
import { rateDraw } from "./model";
import { planDraws } from "./plan";

const DAY = 86_400_000;

/** Tournaments from the last three weeks with their matches and draw. */
async function recentEvents(now: Date) {
  const events = await db()
    .select({ t: tournaments, d: draws })
    .from(tournaments)
    .leftJoin(draws, eq(draws.tournamentId, tournaments.id))
    .where(gte(tournaments.startsOn, new Date(now.getTime() - 21 * DAY).toISOString().slice(0, 10)));
  if (events.length === 0) return [];
  const rows = await db()
    .select()
    .from(matches)
    .where(and(inArray(matches.tournamentId, events.map((e) => e.t.id)), ne(matches.status, "cancelled")));
  return events.map(({ t, d }) => {
    const own = rows.filter((m) => m.tournamentId === t.id);
    return { t, d, own, started: own.some((m) => m.status !== "scheduled" || (m.startsAt !== null && m.startsAt <= now)) };
  });
}

type Recent = Awaited<ReturnType<typeof recentEvents>>[number];

function toDrawMatches(own: Recent["own"], slots: Slot[]): DrawMatch[] {
  const rounds = roundsIn(slots);
  return own.flatMap((m) => {
    const round = roundIndex(m.round, rounds);
    return round === null ? [] : [{ round, a: m.playerA, b: m.playerB, winner: m.winner && (m.winner === "a" ? m.playerA : m.playerB) }];
  });
}

export async function ratingsOf(ids: string[]): Promise<Map<string, PlayerRatings>> {
  if (ids.length === 0) return new Map();
  const rows = await db().select().from(ratings).where(inArray(ratings.playerId, ids));
  return new Map(
    rows.map((r) => [
      r.playerId,
      {
        overall: { elo: r.overall, matches: r.overallMatches },
        hard: { elo: r.hard, matches: r.hardMatches },
        clay: { elo: r.clay, matches: r.clayMatches },
        grass: { elo: r.grass, matches: r.grassMatches },
      },
    ]),
  );
}

const playersIn = (slots: Slot[]) => slots.flatMap((s) => (typeof s === "object" ? [s.player] : []));

/** Fetches the draws that are due, then writes down the chances for each round that has begun. */
export async function syncTitles(key: string, now = new Date(), fetcher: typeof fetch = fetch) {
  const report = { requests: 0, locked: 0, problems: [] as string[] };
  let events = await recentEvents(now);
  const { usedLastDay } = await matchStore.state(now);
  const due = planDraws(
    events
      .filter((e) => e.own.length > 0)
      .map(({ t, d, own, started }) => ({
        id: t.id, level: t.level, slots: d?.slots ?? null, requests: d?.requests ?? 0, fetchedAt: d?.fetchedAt ?? null, started,
        matches: d?.slots ? toDrawMatches(own, d.slots) : [],
      })),
    now,
    DAILY_LIMIT - usedLastDay,
  );

  for (const { id, requests, slots: held } of due) {
    const { t } = events.find((e) => e.t.id === id)!;
    let slots: Slot[] | null = null;
    let ok = true;
    try {
      const got = await fetchDraw({ tour: t.tour, sourceName: t.sourceName ?? t.name, startsOn: t.startsOn }, key, fetcher);
      if (got) {
        const known = got.flatMap((s) => (typeof s === "object" ? [{ tour: t.tour, player: s }] : []));
        const { ours, problems } = await resolvePlayers(known);
        report.problems.push(...problems);
        slots = got.map((s) => {
          if (typeof s === "string") return s;
          const player = ours.get(sourceId(t.tour, s));
          return player ? { player } : "unknown";
        });
      } else report.problems.push(`No usable draw yet for ${t.name} (${t.tour}).`);
    } catch (e) {
      ok = false;
      report.problems.push(e instanceof Error ? e.message : String(e));
    }
    report.requests++;
    await matchStore.record({ kind: "draw", requests: 1, ok, at: now });
    const row = { slots: slots ?? held, requests: requests + 1, fetchedAt: now };
    await db().insert(draws).values({ tournamentId: id, ...row }).onConflictDoUpdate({ target: draws.tournamentId, set: row });
  }

  if (due.length > 0) events = await recentEvents(now);
  report.locked = await lockRounds(events, now);
  return report;
}

/** Round r is written once everyone in it is known, from the results before it only, so a late run gives the same numbers. */
async function lockRounds(events: Recent[], now: Date) {
  const drawn = events.filter((e) => e.d?.slots);
  if (drawn.length === 0) return 0;
  const held = await db().select({ id: titleChances.tournamentId, round: titleChances.round }).from(titleChances).where(inArray(titleChances.tournamentId, drawn.map((e) => e.t.id)));
  const has = new Set(held.map((h) => `${h.id}|${h.round}`));
  const rows: (typeof titleChances.$inferInsert)[] = [];
  for (const { t, d, own, started } of drawn) {
    const played = toDrawMatches(own, d!.slots!);
    const slots = applyChanges(d!.slots!, played);
    const ratings = await ratingsOf(playersIn(slots));
    const event = { tour: t.tour, surface: t.surface, slam: t.grandSlam };
    const complete = !slots.includes("unknown");
    const all = rateDraw(event, slots, played, ratings).chances;
    for (let r = 0; r < roundsIn(slots); r++) {
      const settled = r === 0 ? started || complete : complete && all.every((c) => c.reach[r] === 0 || c.reach[r] === 1);
      if (!settled) break;
      if (has.has(`${t.id}|${r}`)) continue;
      const { chances } = rateDraw(event, slots, played.filter((m) => m.round < r), ratings);
      rows.push({ tournamentId: t.id, round: r, chances: Object.fromEntries(chances.map((c) => [c.player, c.title])), lockedAt: now });
    }
  }
  if (rows.length > 0) await db().insert(titleChances).values(rows).onConflictDoNothing();
  return rows.length;
}

/** Every recent tournament with a draw, ready to show. */
export async function readTitles(now = new Date()) {
  const events = (await recentEvents(now)).filter((e) => e.d?.slots);
  if (events.length === 0) return [];
  const starts = await db().select().from(titleChances).where(and(inArray(titleChances.tournamentId, events.map((e) => e.t.id)), eq(titleChances.round, 0)));
  return Promise.all(
    events.map(async ({ t, d, own, started }) => {
      const played = toDrawMatches(own, d!.slots!);
      const slots = applyChanges(d!.slots!, played);
      const ids = playersIn(slots);
      const [ratings, people] = await Promise.all([ratingsOf(ids), db().select().from(players).where(inArray(players.id, ids))]);
      const seeds = new Map(own.flatMap((m) => [[m.playerA, m.seedA], [m.playerB, m.seedB]] as const).filter(([, seed]) => seed !== null));
      const names = new Map(
        people.map((p): [string, MatchPlayer] => [p.id, { id: p.id, name: p.name, short: p.short, country: p.country ?? undefined, seed: seeds.get(p.id) ?? undefined }]),
      );
      return {
        tournament: t,
        started,
        slots,
        names,
        start: starts.find((s) => s.tournamentId === t.id)?.chances,
        ...rateDraw({ tour: t.tour, surface: t.surface, slam: t.grandSlam }, slots, played, ratings),
      };
    }),
  );
}
