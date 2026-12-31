"use client";

import { NetBar } from "@/components/NetBar";
import { modelPick } from "@/lib/scoring";
import { useTakes } from "@/lib/takes";
import type { BoardMatch, Side } from "@/lib/types";
import styles from "./today.module.css";

/** The rest of the day: chances until the fan asks for the results, then scores. */
export function OtherMatches({ dayId, matches }: { dayId: string; matches: BoardMatch[] }) {
  const settled = useTakes().revealed.includes(dayId);
  return (
    <div className={styles.others}>
      {(["ATP", "WTA"] as const).map((tour) => (
        <div key={tour}>
          <h3>{tour}</h3>
          <ul>
            {matches
              .filter((m) => m.tour === tour)
              .map((m) => {
                const strong = settled ? m.outcome?.winner : modelPick(m);
                const name = (side: Side) => <span data-strong={strong === side || undefined}>{m[side].short}</span>;
                return (
                  <li key={m.id}>
                    {name("a")}
                    {settled && m.outcome ? (
                      <span className={styles.score}>{m.outcome.kind === "walkover" ? "Walkover" : `${m.outcome.score}${m.outcome.kind === "retired" ? ", retired" : ""}`}</span>
                    ) : (
                      <span className={styles.odds}>
                        <span>{m.chanceA}</span>
                        <NetBar chanceA={m.chanceA} />
                        <span>{100 - m.chanceA}</span>
                      </span>
                    )}
                    {name("b")}
                  </li>
                );
              })}
          </ul>
        </div>
      ))}
    </div>
  );
}
