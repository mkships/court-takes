import "server-only";
import { asc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { players, rankings } from "@/db/schema";
import { tourStandings } from "@/lib/players/read";
import type { Surface, Tour } from "@/lib/types";
import { disagreement } from "./compare";
import { RANKINGS_TAG } from "./store";

/** How many places the full lists show. */
export const FULL = 100;

export interface Listed {
  /** Null when we have no page for them. */
  id: string | null;
  name: string;
  country: string | null;
}

export type OfficialRow = Listed & { position: number; points: number; before: number | null; elo: number | null };
export type EloRow = Listed & { position: number; rating: number; rank: number | null; surfaces: Record<Surface, number | null> };

export interface RankingLists {
  official: OfficialRow[];
  /** The Monday the official list was published. */
  asOf: string | null;
  elo: EloRow[];
  /** One or two sentences on where the lists part. */
  talk: string[];
}

/** A tour's official ranking and our Elo, the top 100 of each. */
export async function loadLists(tour: Tour): Promise<RankingLists> {
  "use cache";
  cacheTag(RANKINGS_TAG);
  cacheLife("hours");
  if (!process.env.DATABASE_URL) return { official: [], asOf: null, elo: [], talk: [] };
  const [rows, rated] = await Promise.all([
    db().select({ r: rankings, p: players }).from(rankings).leftJoin(players, eq(players.id, rankings.playerId)).where(eq(rankings.tour, tour)).orderBy(asc(rankings.position)).limit(FULL),
    tourStandings(tour),
  ]);
  const placed = rated.filter((p) => p.standings.overall.place);
  const eloOf = new Map(placed.map((p) => [p.id, p.standings.overall.place]));
  const official = rows.map(({ r, p }): OfficialRow => ({
    id: p?.id ?? null, name: p?.name ?? r.name, country: p?.country ?? r.country, position: r.position, points: r.points, before: r.before, elo: (p && eloOf.get(p.id)) ?? null,
  }));
  const elo = placed.slice(0, FULL).map((p): EloRow => ({
    id: p.id, name: p.name, country: p.country, position: p.standings.overall.place!, rating: Math.round(p.standings.overall.rating), rank: p.rank,
    surfaces: { hard: p.standings.hard.place, clay: p.standings.clay.place, grass: p.standings.grass.place },
  }));
  return { official, asOf: rows[0]?.r.asOf ?? null, elo, talk: official.length ? disagreement(official, elo) : [] };
}
