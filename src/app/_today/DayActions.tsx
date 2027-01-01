"use client";

import Link from "next/link";
import button from "@/components/Button.module.css";
import { Icon } from "@/components/Icon";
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
        <button type="button" className={button.main} onClick={() => reveal(day.id)}>
          See what happened
          <Icon name="arrow" size={18} />
        </button>
      )}
      {over && (
        <Link href={`/recap/${day.practice ? "practice" : day.id}`} className={done ? button.main : button.quiet}>
          {done ? "See the full recap" : "See the recap so far"}
          <Icon name="arrow" size={18} />
        </Link>
      )}
      {share && (
        <ShareDialog
          {...share}
          className={over || day.practice ? button.quiet : button.main}
          title="My takes on the Daily Eight"
          label={done ? "Share my result" : "Share my takes"}
          alt={`Share card with my takes: ${picked.map((m) => m[picks[m.id]].short).join(", ")}`}
        />
      )}
      {day.practice && done && (
        <button type="button" className={button.quiet} onClick={() => startAgain(day.id, eight.map((m) => m.id))}>
          <Icon name="again" size={18} />
          Play again
        </button>
      )}
    </div>
  );
}
