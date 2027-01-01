import "server-only";
import { and, desc, eq, inArray, isNotNull, max, or, sql } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { playerEras, players, ratings } from "@/db/schema";
import type { BestOf, Surface, Tour } from "../types.ts";
import { careerEras } from "./eras.ts";
import type { EraPlayer, Matchup, Pick } from "./matchup.ts";

/** Everyone in `ids`, in that order, with every era they can play from. */
async function load(ids: string[]): Promise<EraPlayer[]> {
  if (!ids.length) return [];
  const [people, eras, current] = await Promise.all([
    db().select().from(players).where(inArray(players.id, ids)),
    db().select().from(playerEras).where(inArray(playerEras.playerId, ids)),
    db().select().from(ratings).where(inArray(ratings.playerId, ids)),
  ]);
  return ids.flatMap((id) => {
    const person = people.find((p) => p.id === id);
    const career = careerEras(id, eras.filter((e) => e.playerId === id), current.find((r) => r.playerId === id));
    return person && career.length ? [{ id, tour: person.tour, name: person.name, short: person.short, country: person.country ?? undefined, eras: career }] : [];
  });
}

/** Names without accents, so "swiatek" finds Świątek. */
const plainName = sql`lower(translate(regexp_replace(normalize(${players.name}, NFD), '[\u0300-\u036f]', '', 'g'), 'łŁøØđĐ', 'lLoOdD'))`;

/** Players with a name that starts with the text, the highest peaks first. */
export async function searchPlayers(tour: Tour, text: string, limit = 12) {
  if (!process.env.DATABASE_URL) return [];
  const wanted = text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim().replace(/[\\%_]/g, "\\$&");
  const starts = [`${wanted}%`, `% ${wanted}%`, `%-${wanted}%`].map((like) => sql`${plainName} like ${like}`);
  const found = await db()
    .select({ id: players.id })
    .from(players)
    .leftJoin(playerEras, and(eq(playerEras.playerId, players.id), eq(playerEras.kind, "peak")))
    .leftJoin(ratings, eq(ratings.playerId, players.id))
    .where(and(eq(players.tour, tour), or(isNotNull(playerEras.id), isNotNull(ratings.playerId)), wanted ? or(...starts) : undefined))
    .orderBy(desc(sql`coalesce(${playerEras.overall}, ${ratings.overall})`), players.name)
    .limit(limit);
  return load(found.map((p) => p.id));
}

const EXAMPLES: { a: string; b: string; surface: Surface; bestOf: BestOf }[] = [
  { a: "atp-103819-peak", b: "atp-207989-peak", surface: "grass", bestOf: 5 },
  { a: "atp-100437-peak", b: "atp-104745-peak", surface: "clay", bestOf: 5 },
  { a: "wta-200414-peak", b: "wta-200033-peak", surface: "hard", bestOf: 3 },
  { a: "atp-103819-peak", b: "atp-103819-2017", surface: "hard", bestOf: 3 },
];

const playerOf = (eraId: string) => eraId.slice(0, eraId.lastIndexOf("-"));

/**
 * The matchups worth trying first, and a way to find the two eras in an address.
 * Cached for one request, because the page and its metadata both need it.
 */
export const loadMatchups = cache(async (a: string, b: string): Promise<{ tries: Matchup[]; find: (eraId: string) => Pick | undefined; asOf?: string }> => {
  if (!process.env.DATABASE_URL) return { tries: [], find: () => undefined };
  const [known, [latest]] = await Promise.all([
    load([...new Set([...EXAMPLES.flatMap((e) => [e.a, e.b]), a, b].map(playerOf))]),
    db().select({ asOf: max(ratings.asOf) }).from(ratings),
  ]);
  const asOf = latest?.asOf ?? undefined;
  const find = (eraId: string): Pick | undefined => {
    const player = known.find((p) => p.id === playerOf(eraId));
    const era = player?.eras.find((e) => e.id === eraId);
    return player && era && { player, era };
  };
  const tries = EXAMPLES.flatMap((e): Matchup[] => {
    const [first, second] = [find(e.a), find(e.b)];
    return first && second ? [{ ...e, a: first, b: second }] : [];
  });
  return { tries, find, asOf };
});
