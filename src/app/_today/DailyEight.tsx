"use client";

import Link from "next/link";
import { MatchCard } from "@/components/MatchCard";
import { PickRows } from "@/components/PickRow";
import { TakePanel } from "@/components/TakePanel";
import { pairTours } from "@/lib/pair-tours";
import { useDay } from "@/lib/today-state";
import type { BoardMatch, Day } from "@/lib/types";
import { Meter } from "./DayPanel";
import styles from "./today.module.css";

export type WhichDay = Pick<Day, "id" | "practice">;

/** Every match of the eight as a small card, two side by side, so a fan can pick them all without scrolling. The first is the match of the day. */
export function DailyEight({ day, eight }: { day: WhichDay; eight: BoardMatch[] }) {
  const { picks, state } = useDay(day, eight);
  return (
    <section className={styles.eight} aria-label="Matches to pick">
      <div className={styles.bar}>
        <Meter picked={eight.filter((m) => picks[m.id]).length} of={eight.length} />
      </div>
      <div className={styles.matches}>
        {pairTours(eight).map((m) => {
          const now = state(m);
          return (
            <MatchCard key={m.id} match={m} state={now} preview={!m.real || m.preview} compact lead={m === eight[0]}>
              <PickRows match={m} pick={picks[m.id]} state={now} />
              <TakePanel match={m} state={now} />
            </MatchCard>
          );
        })}
        {eight.length % 2 > 0 && (
          <p className={styles.rest}>
            That’s every match to pick today.
            <Link href="/matches">See the whole day</Link>
          </p>
        )}
      </div>
    </section>
  );
}
