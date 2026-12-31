"use client";

import Link from "next/link";
import { MatchCard } from "@/components/MatchCard";
import { PickRows } from "@/components/PickRow";
import { ShareDialog } from "@/components/ShareDialog";
import { TakePanel } from "@/components/TakePanel";
import { word } from "@/lib/recap/day";
import { isHotTake } from "@/lib/scoring";
import { listOf } from "@/lib/take-text";
import { reveal, startAgain } from "@/lib/takes";
import { useDay } from "@/lib/today-state";
import type { BoardMatch, Day } from "@/lib/types";
import styles from "./today.module.css";

export type WhichDay = Pick<Day, "id" | "practice">;

/** Every match of the eight after the match of the day, then what to do next. */
export function DailyEight({ day, eight }: { day: WhichDay; eight: BoardMatch[] }) {
  const { picks, state } = useDay(day, eight);
  const rest = eight.slice(1);

  return (
    <section className={styles.eight} aria-label="The rest of the Daily Eight">
      <div className={styles.head}>
        <h2>{rest.length ? `The other ${word(rest.length)}` : "Just one match today"}</h2>
      </div>
      <div className={styles.matches}>
        {rest.map((m) => {
          const now = state(m);
          return (
            <MatchCard key={m.id} match={m} state={now} preview={!m.real || m.preview}>
              <PickRows match={m} pick={picks[m.id]} state={now} />
              <TakePanel match={m} state={now} />
            </MatchCard>
          );
        })}
      </div>
      <Finish day={day} eight={eight} />
    </section>
  );
}

function Finish({ day, eight }: { day: WhichDay; eight: BoardMatch[] }) {
  const { picks, state, left, share } = useDay(day, eight);
  const over = eight.filter((m) => state(m) === "over").length;
  const done = over === eight.length;
  const picked = eight.filter((m) => picks[m.id]);
  const hotTakes = picked.filter((m) => isHotTake(m, picks[m.id])).map((m) => m[picks[m.id]].short);

  let title = `${left} to go`;
  let text = day.practice ? "Then see what really happened." : "Each match takes picks until it could start.";
  if (done) {
    title = "That’s how it went";
    text = day.practice ? "These are the real results from January." : "The next eight open 12 hours before their first match.";
  } else if (!left) {
    title = !picked.length ? "Picks are closed" : picked.length === eight.length ? `All ${word(eight.length)} are in` : "Your takes are in";
    text = !picked.length ? "The next eight open 12 hours before their first match." : hotTakes.length ? `Your Hot Takes: ${listOf(hotTakes)}.` : "No Hot Takes today. You went with the model.";
  }

  return (
    <div className={styles.finish}>
      <div>
        <h3>{title}</h3>
        <p>{text}</p>
      </div>
      <div className={styles.actions}>
        {over > 0 && (
          <Link href={`/recap/${day.practice ? "practice" : day.id}`} className={done ? styles.main : styles.quiet}>
            {done ? "See the full recap" : "See the recap so far"}
          </Link>
        )}
        {day.practice && !done && !left && (
          <button type="button" className={styles.main} onClick={() => reveal(day.id)}>
            See what happened
          </button>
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
    </div>
  );
}
