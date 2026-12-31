import { counts, modelPick } from "@/lib/scoring";
import { outcomeOf } from "@/lib/takes/outcome";
import type { BoardRow } from "./board";

/** Whether the model was right, or undefined for a match that has no result or doesn't count. */
export function modelWasRight(row: BoardRow): boolean | undefined {
  if (row.chanceA === null || !row.winner) return undefined;
  const outcome = outcomeOf(row);
  if (!outcome || !counts(outcome)) return undefined;
  return modelPick({ chanceA: row.chanceA }) === row.winner;
}
