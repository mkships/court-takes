import type { matches, SetScore } from "@/db/schema";
import type { Outcome } from "@/lib/types";

type Row = Pick<typeof matches.$inferSelect, "status" | "winner" | "sets">;

/** 6-4, 7-5 and 7-6 are complete sets. 4-1, 6-5 and 6-6 are not. */
const complete = ({ a, b }: SetScore) => Math.max(a, b) >= 7 || (Math.max(a, b) === 6 && Math.abs(a - b) >= 2);

const score = (sets: SetScore[]) =>
  sets.map((set) => `${set.a}-${set.b}${set.tiebreak === undefined ? "" : `(${set.tiebreak})`}`).join(" ");

/** How a stored match ended, or undefined if it has not. A cancelled match is void, like a walkover. */
export function outcomeOf({ status, winner, sets }: Row): Outcome | undefined {
  if (status === "cancelled") return { kind: "walkover", winner: winner ?? "a" };
  if (!winner) return undefined;
  if (status === "finished") return { kind: "completed", winner, score: score(sets) };
  if (status === "walkover") return { kind: "walkover", winner };
  if (status === "retired" || status === "defaulted")
    return { kind: "retired", winner, score: `${score(sets)} ${status === "retired" ? "RET" : "DEF"}`.trim(), setsCompleted: sets.filter(complete).length };
}
