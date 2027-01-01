import "server-only";
import { db } from "@/db";
import { whatIfPicks } from "@/db/schema";
import type { Matchup } from "./matchup";

type Call = Required<Pick<Matchup, "a" | "b" | "surface" | "bestOf" | "take">>;

const stretch = ({ player, era }: Matchup["a"]) => era.id.slice(player.id.length + 1);

/** Keeps a fan's first call on a match. A later one on the same match and court changes nothing. */
export async function writeCall(userId: string, { a, b, surface, bestOf, take }: Call) {
  const turned = a.era.id > b.era.id;
  const [first, second] = turned ? [b, a] : [a, b];
  await db()
    .insert(whatIfPicks)
    .values({
      userId,
      playerA: first.player.id,
      eraA: stretch(first),
      playerB: second.player.id,
      eraB: stretch(second),
      surface,
      bestOf,
      side: turned ? (take === "a" ? "b" : "a") : take,
    })
    .onConflictDoNothing();
}
