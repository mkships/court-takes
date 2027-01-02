import "server-only";
import { and, eq, isNotNull, max, ne, or } from "drizzle-orm";
import { cacheLife } from "next/cache";
import { db } from "@/db";
import { dailyEight, matches, matchPreviews, playerEras, players, ratings } from "@/db/schema";
import { loadRivalries } from "@/lib/h2h/rivalries";

export interface ListedPage {
  path: string;
  changed?: Date;
}

/** Pages that are always there. A page with `robots: { index: false }` never belongs here. */
const FIXED = [
  "/", "/matches", "/title-chances", "/players", "/players/wta", "/players/atp/ranking", "/players/atp/elo", "/players/wta/ranking", "/players/wta/elo",
  "/h2h", "/what-if", "/track-record", "/leaderboard", "/credits",
];

/** Every page search engines should know about: the fixed ones, recaps, match previews, the biggest rivalries and the players our own search finds. */
export async function listedPages(): Promise<ListedPage[]> {
  "use cache";
  cacheLife("hours");
  const fixed = FIXED.map((path) => ({ path }));
  if (!process.env.DATABASE_URL) return fixed;
  const [days, previews, rivalries, people] = await Promise.all([
    db()
      .select({ day: dailyEight.day, changed: max(matches.updatedAt) })
      .from(dailyEight)
      .innerJoin(matches, eq(matches.id, dailyEight.matchId))
      .where(eq(matches.status, "finished"))
      .groupBy(dailyEight.day)
      .orderBy(dailyEight.day),
    db().select({ id: matches.id, changed: matches.updatedAt }).from(matchPreviews).innerJoin(matches, eq(matches.id, matchPreviews.matchId)).where(ne(matches.status, "cancelled")).orderBy(matches.id),
    loadRivalries(),
    db()
      .select({ id: players.id })
      .from(players)
      .leftJoin(playerEras, and(eq(playerEras.playerId, players.id), eq(playerEras.kind, "peak")))
      .leftJoin(ratings, eq(ratings.playerId, players.id))
      .where(or(isNotNull(playerEras.id), isNotNull(ratings.playerId)))
      .orderBy(players.id),
  ]);
  const pairs = rivalries ? [rivalries.now, rivalries.ever].flatMap((r) => [...r.ATP, ...r.WTA]) : [];
  return [
    ...fixed,
    ...days.map(({ day, changed }) => ({ path: `/recap/${day}`, changed: changed ?? undefined })),
    ...previews.map(({ id, changed }) => ({ path: `/match/${encodeURIComponent(id)}`, changed })),
    // In the same order as the page's canonical address.
    ...[...new Set(pairs.map(([a, b]) => `/h2h/${[a.id, b.id].sort().join("/")}`))].map((path) => ({ path })),
    ...people.map(({ id }) => ({ path: `/player/${id}` })),
  ];
}
