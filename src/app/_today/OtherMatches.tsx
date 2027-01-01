"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import { modelPick } from "@/lib/scoring";
import { useDay } from "@/lib/today-state";
import type { BoardMatch, Side } from "@/lib/types";
import type { WhichDay } from "./DailyEight";
import styles from "./today.module.css";

function scoreOf({ outcome, chanceA }: BoardMatch) {
  if (!outcome) return `${chanceA}–${100 - chanceA}`;
  if (outcome.kind === "walkover") return "Walkover";
  return outcome.kind === "retired" ? `${outcome.score}, retired` : outcome.score;
}

/** The rest of the day, one line each: the model's chances until a match is over, then its score. */
export function OtherMatches({ day, matches }: { day: WhichDay; matches: BoardMatch[] }) {
  const { state } = useDay(day, matches);
  const over = matches.filter((m) => state(m) === "over").length;
  const heading = over === matches.length ? "Score" : over ? "Win chance or score" : "Win chance";
  return (
    <div className={styles.tables}>
      {(["ATP", "WTA"] as const).map((tour) => {
        const mine = matches.filter((m) => m.tour === tour);
        if (!mine.length) return null;
        return (
          <table key={tour}>
            <thead>
              <tr>
                <th scope="col">{tour}</th>
                <th scope="col">{heading}</th>
                <td />
              </tr>
            </thead>
            <tbody>
              {mine.map((m) => {
                const shown = state(m) === "over" ? m : { ...m, outcome: undefined };
                const opens = !m.real || m.preview;
                const strong = shown.outcome?.winner ?? modelPick(m);
                const name = (side: Side) => (strong === side ? <b>{m[side].short}</b> : m[side].short);
                const names = (
                  <>
                    {name("a")} v {name("b")}
                  </>
                );
                return (
                  <tr key={m.id}>
                    <th scope="row">
                      {opens ? <Link href={`/match/${m.id}`}>{names}</Link> : names}
                    </th>
                    <td>{scoreOf(shown)}</td>
                    <td>{opens && <Icon name="next" size={16} />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        );
      })}
    </div>
  );
}
