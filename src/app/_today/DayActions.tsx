"use client";

import Link from "next/link";
import { ShareDialog } from "@/components/ShareDialog";
import { reveal, startAgain } from "@/lib/takes";
import { useDay } from "@/lib/today-state";
import type { BoardMatch } from "@/lib/types";
import type { WhichDay } from "./DailyEight";
import styles from "./today.module.css";

/** What a fan can do once the picks are in. */
export function DayActions({ day, eight }: { day: WhichDay; eight: BoardMatch[] }) {
  const { picks, state, left, share } = useDay(day, eight);
  const over = eight.some((m) => state(m) === "over");
  const done = eight.every((m) => state(m) === "over");
  const picked = eight.filter((m) => picks[m.id]);
  return (
    <div className={styles.actions}>
      {day.practice && !done && !left && (
        <button type="button" className={styles.main} onClick={() => reveal(day.id)}>
          See what happened
        </button>
      )}
      {over && (
        <Link href={`/recap/${day.practice ? "practice" : day.id}`} className={done ? styles.main : styles.quiet}>
          {done ? "See the full recap" : "See the recap so far"}
        </Link>
      )}
      {share && (
        <ShareDialog
          {...share}
          className={over || day.practice ? styles.quiet : styles.main}
          title="My takes on the Daily Eight"
          label={done ? "Share my result" : "Share my takes"}
          alt={`Share card with my takes: ${picked.map((m) => m[picks[m.id]].short).join(", ")}`}
        />
      )}
      {day.practice && done && (
        <button type="button" className={styles.quiet} onClick={() => startAgain(day.id, eight.map((m) => m.id))}>
          Play again
        </button>
      )}
    </div>
  );
}
