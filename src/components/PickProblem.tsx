"use client";

import { useTakes } from "@/lib/takes";
import styles from "./PickProblem.module.css";

const LINES = {
  locked: "Too late for that one. The match could have started, so picks are closed.",
  unavailable: "That pick wasn’t saved. Try again in a moment.",
};

/** Says why a pick on this match was undone. Put it with the pick buttons. */
export function PickProblem({ matchId }: { matchId: string }) {
  const { problem } = useTakes();
  return (
    <span role="status" className={styles.problem}>
      {problem?.matchId === matchId && LINES[problem.reason]}
    </span>
  );
}
