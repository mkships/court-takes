import { chanceOf, counts, modelPick } from "@/lib/scoring";
import { outcomeOf } from "@/lib/takes/outcome";
import type { Side } from "@/lib/types";
import type { BoardRow } from "./board";

type Rated = BoardRow & { chanceA: number };

/** What a day comes down to. Before the matches: the closest one and the surest. After them: how the model did and the biggest upset. */
export type Highlights =
  | { kind: "ahead"; closest: Rated; surest: Rated; favourite: Side }
  | { kind: "over"; right: number; of: number; upset?: { row: Rated; winner: Side; chance: number } };

/** Fewer than this many matches need no summing up. */
const AHEAD = 3;
const OVER = 2;

/** Whether the model was right, or undefined for a match that has no result or doesn't count. */
export function modelWasRight(row: BoardRow): boolean | undefined {
  if (row.chanceA === null || !row.winner) return undefined;
  const outcome = outcomeOf(row);
  if (!outcome || !counts(outcome)) return undefined;
  return modelPick({ chanceA: row.chanceA }) === row.winner;
}

export function highlights(rows: BoardRow[]): Highlights | null {
  const rated = rows.filter((r): r is Rated => r.chanceA !== null);
  const top = (r: Rated) => Math.max(r.chanceA, 100 - r.chanceA);
  const ahead = rated.filter((r) => r.status === "scheduled").sort((x, y) => top(x) - top(y));
  if (ahead.length >= AHEAD) {
    const surest = ahead.at(-1)!;
    return { kind: "ahead", closest: ahead[0]!, surest, favourite: modelPick(surest) };
  }
  const over = rated.filter((r) => modelWasRight(r) !== undefined);
  if (over.length < OVER) return null;
  const upset = over
    .map((row) => ({ row, winner: row.winner!, chance: chanceOf(row, row.winner!) }))
    .filter((u) => u.chance < 50)
    .sort((x, y) => x.chance - y.chance)[0];
  return { kind: "over", right: over.filter(modelWasRight).length, of: over.length, ...(upset ? { upset } : {}) };
}
