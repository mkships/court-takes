import "server-only";
import { desc, eq, or } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { pastResults, players } from "@/db/schema";
import type { BoardRow } from "@/lib/matches/board";
import { loadBoard } from "@/lib/matches/read";
import { roundName, showScore } from "@/lib/players/results";
import { eventName } from "@/lib/preview/stats";
import { outcomeOf } from "@/lib/recap/day";
import { RESULTS_TAG } from "@/lib/results/update";
import { otherSide } from "@/lib/scoring";
import { lastOf, nextOf, sideOf } from "./board";
import type { PlayerChoice } from "./server";

export interface LastResult {
  won: boolean;
  opponent: string;
  /** From the winner's side. Null for a walkover. */
  score: string | null;
  event: string;
  round: string;
}

/** What a followed player is up to: the match they are in or play next, or else their last result. */
export interface News {
  player: PlayerChoice;
  next?: BoardRow;
  last?: LastResult;
}

/** From the results archive, for players who haven't played in the last two days. */
async function archived(id: string): Promise<LastResult | undefined> {
  "use cache";
  cacheTag(RESULTS_TAG);
  cacheLife("hours");
  const [row] = await db()
    .select()
    .from(pastResults)
    .where(or(eq(pastResults.winner, id), eq(pastResults.loser, id)))
    .orderBy(desc(pastResults.playedOn), desc(pastResults.position))
    .limit(1);
  if (!row) return undefined;
  const won = row.winner === id;
  const [other] = await db().select({ short: players.short }).from(players).where(eq(players.id, won ? row.loser : row.winner));
  return {
    won,
    opponent: other?.short ?? (won ? row.loserName : row.winnerName),
    score: row.walkover ? null : showScore(row.score),
    event: eventName(row.event),
    round: roundName(row.round),
  };
}

function fromBoard(row: BoardRow, id: string): LastResult {
  const side = sideOf(row, id)!;
  const outcome = outcomeOf(row);
  return {
    won: row.winner === side,
    opponent: row[otherSide(side)].short,
    score: !outcome || outcome.kind === "walkover" ? null : outcome.kind === "retired" ? `${outcome.score} ret.` : outcome.score,
    event: row.event.name,
    round: row.round,
  };
}

/** Those with a match to come stand first, soonest first. Reads only what is stored. */
export async function newsOf(followed: PlayerChoice[], now = Date.now()): Promise<News[]> {
  if (!followed.length) return [];
  const { rows } = await loadBoard();
  const news = await Promise.all(
    followed.map(async (player): Promise<News> => {
      const next = nextOf(rows, player.id, now);
      if (next) return { player, next };
      const last = lastOf(rows, player.id);
      return { player, last: last ? fromBoard(last, player.id) : await archived(player.id) };
    }),
  );
  const at = ({ next }: News) => (!next ? 3e15 : next.status === "in_progress" ? 0 : next.startsAt ? Date.parse(next.startsAt) : 2e15);
  return news.sort((x, y) => at(x) - at(y) || x.player.short.localeCompare(y.player.short));
}
