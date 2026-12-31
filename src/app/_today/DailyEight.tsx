"use client";

import Link from "next/link";
import { PickRows } from "@/components/PickRow";
import { isHotTake } from "@/lib/scoring";
import { listOf, resultText, settledNote, stakes, takeNote } from "@/lib/take-text";
import { reveal, startAgain, useTakes } from "@/lib/takes";
import type { BoardMatch } from "@/lib/types";
import { ShareTakes } from "./ShareTakes";
import styles from "./today.module.css";

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven"];

/** Every match of the eight after the match of the day, then what to do once all are picked. */
export function DailyEight({ dayId, eight }: { dayId: string; eight: BoardMatch[] }) {
  const { picks, revealed } = useTakes();
  const over = revealed.includes(dayId);
  const rest = eight.slice(1);
  const left = eight.filter((m) => !picks[m.id]).length;
  const hotTakes = eight.filter((m) => picks[m.id] && isHotTake(m, picks[m.id])).map((m) => m[picks[m.id]].short);

  return (
    <section className={styles.eight}>
      <div className={styles.head}>
        <h2>The other {WORDS[rest.length] ?? rest.length}</h2>
        <span aria-live="polite">
          {eight.length - left} of {eight.length} picked
        </span>
      </div>
      <div className={styles.matches}>
        {rest.map((m) => {
          const pick = picks[m.id];
          return (
            <div key={m.id} className={styles.row}>
              <PickRows match={m} pick={pick} state={over ? "over" : "open"} />
              <p className={styles.say}>
                {over ? resultText(m) : m.why}
                <strong>{over ? settledNote(m, pick) : pick ? takeNote(m, pick) : stakes(m)}</strong>
                <Link href={`/match/${m.id}`} aria-label={`Match preview: ${m.a.short} v ${m.b.short}`}>
                  Match preview
                </Link>
              </p>
            </div>
          );
        })}
        <div className={styles.finish}>
          {over ? (
            <>
              <h3>That’s how it went</h3>
              <p>These are the real results from January.</p>
              <div className={styles.actions}>
                <Link href="/recap/practice" className={styles.main}>
                  See the full recap
                </Link>
                <button type="button" className={styles.quiet} onClick={() => startAgain(dayId, eight.map((m) => m.id))}>
                  Play again
                </button>
              </div>
            </>
          ) : left ? (
            <>
              <h3>{left} to go</h3>
              <p>Then see what really happened.</p>
            </>
          ) : (
            <>
              <h3>All eight are in</h3>
              <p>{hotTakes.length ? `Your Hot Takes: ${listOf(hotTakes)}.` : "No Hot Takes today. You went with the model."}</p>
              <div className={styles.actions}>
                <button type="button" className={styles.main} onClick={() => reveal(dayId)}>
                  See what happened
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      {!left && !over && <ShareTakes eight={eight} picks={picks} />}
    </section>
  );
}
