import "server-only";
import { and, asc, count, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { follows, players, ratings } from "@/db/schema";
import { currentFan } from "@/lib/account/session";
import type { Tour } from "@/lib/types";

export interface PlayerChoice {
  id: string;
  tour: Tour;
  name: string;
  short: string;
  country: string | null;
}

const choice = { id: players.id, tour: players.tour, name: players.name, short: players.short, country: players.country };

/** More than any real fan needs. It keeps a script from filling the table. */
const MOST = 100;

/** Who the visitor follows, so a board can put their matches first. */
export async function myFollows(): Promise<PlayerChoice[]> {
  const fan = await currentFan();
  if (!fan) return [];
  return db().select(choice).from(follows).innerJoin(players, eq(players.id, follows.playerId)).where(eq(follows.userId, fan.id)).orderBy(players.short);
}

/** The highest-ranked players on one tour. A rank is as old as the player's last tournament, so long absences are left out. */
export const topPlayers = (tour: Tour, limit = 8): Promise<PlayerChoice[]> =>
  db().select(choice).from(players).innerJoin(ratings, eq(ratings.playerId, players.id)).where(and(eq(players.tour, tour), sql`${ratings.lastPlayed} > ${ratings.asOf} - 120`)).orderBy(asc(ratings.rank)).limit(limit);

/** Drops accents and case, so "swiatek" finds Świątek. */
const plain = (value: unknown) =>
  sql`lower(translate(regexp_replace(normalize(${value}::text, NFD), '[\\u0300-\\u036f]', '', 'g'), 'łŁđĐøØ', 'lLdDoO'))`;

export async function findPlayers(query: string, limit = 12, tour?: Tour): Promise<PlayerChoice[]> {
  const term = query.trim().replace(/[\\%_]/g, "\\$&");
  if (term.length < 2) return [];
  return db()
    .select(choice)
    .from(players)
    .leftJoin(ratings, eq(ratings.playerId, players.id))
    .where(and(tour && eq(players.tour, tour), sql`${plain(players.name)} like '%' || ${plain(term)} || '%'`))
    .orderBy(sql`${ratings.rank} asc nulls last`, players.name)
    .limit(limit);
}

export const playerExists = async (id: string) => (await db().select({ id: players.id }).from(players).where(eq(players.id, id))).length > 0;

export async function writeFollow(userId: string, playerId: string, on: boolean): Promise<boolean> {
  if (!on) {
    await db().delete(follows).where(and(eq(follows.userId, userId), eq(follows.playerId, playerId)));
    return true;
  }
  const [{ total }] = await db().select({ total: count() }).from(follows).where(eq(follows.userId, userId));
  if (total >= MOST) return false;
  await db().insert(follows).values({ userId, playerId }).onConflictDoNothing();
  return true;
}
