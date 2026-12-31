"use client";

import Link from "next/link";
import { modelPick } from "@/lib/scoring";
import { useTakes } from "@/lib/takes";
import type { BoardMatch, Side } from "@/lib/types";
import styles from "./today.module.css";

/** The rest of the day: chances until the fan asks for the results, then scores. */
export function OtherMatches({ dayId, matches }: { dayId: string; matches: BoardMatch[] }) {
  const settled = useTakes().revealed.includes(dayId);
  return (
    <div className={styles.tables}>
      {(["ATP", "WTA"] as const).map((tour) => (
        <table key={tour}>
          <thead>
            <tr>
              <th scope="col">{tour}</th>
              <th scope="col">{settled ? "Score" : "Win chance"}</th>
            </tr>
          </thead>
          <tbody>
            {matches
              .filter((m) => m.tour === tour)
              .map((m) => {
                const strong = settled ? m.outcome?.winner : modelPick(m);
                const name = (side: Side) => (strong === side ? <b>{m[side].short}</b> : m[side].short);
                return (
                  <tr key={m.id}>
                    <th scope="row">
                      <Link href={`/match/${m.id}`}>
                        {name("a")} v {name("b")}
                      </Link>
                    </th>
                    <td>
                      {!settled || !m.outcome
                        ? `${m.chanceA}–${100 - m.chanceA}`
                        : m.outcome.kind === "walkover"
                          ? "Walkover"
                          : m.outcome.kind === "retired"
                            ? `${m.outcome.score}, retired`
                            : m.outcome.score}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      ))}
    </div>
  );
}
