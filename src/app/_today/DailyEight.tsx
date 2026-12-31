"use client";

import Link from "next/link";
import { MatchPlace } from "@/components/MatchPlace";
import { PickProblem } from "@/components/PickProblem";
import { PickReason } from "@/components/PickReason";
import { PickRows } from "@/components/PickRow";
import { ShareCardPreview } from "@/components/ShareCardPreview";
import { word } from "@/lib/recap/day";
import { isHotTake } from "@/lib/scoring";
import { listOf, resultText, settledNote, stakes, takeNote } from "@/lib/take-text";
import { reveal, startAgain } from "@/lib/takes";
import { useDay } from "@/lib/today-state";
import type { BoardMatch, Day } from "@/lib/types";
import styles from "./today.module.css";

export type WhichDay = Pick<Day, "id" | "practice">;

/** Every match of the eight after the match of the day, then what to do next. */
export function DailyEight({ day, eight }: { day: WhichDay; eight: BoardMatch[] }) {
  const { picks, state, share } = useDay(day, eight);
  const rest = eight.slice(1);
  const picked = eight.filter((m) => picks[m.id]);

  return (
    <section className={styles.eight} aria-label="The rest of the Daily Eight">
      <div className={styles.head}>
        <h2>{rest.length ? `The other ${word(rest.length)}` : "Just one match today"}</h2>
        <span aria-live="polite">
          {picked.length} of {eight.length} picked
        </span>
      </div>
      <div className={styles.matches}>
        {rest.map((m) => {
          const pick = picks[m.id];
          const now = state(m);
          return (
            <div key={m.id} className={styles.row}>
              <MatchPlace match={m} state={now} />
              <PickRows match={m} pick={pick} state={now} />
              <div className={styles.say}>
                <p>
                  {now === "over" ? resultText(m) : m.why}
                  <strong>{now === "over" ? settledNote(m, pick) : pick ? takeNote(m, pick) : now === "open" ? stakes(m) : "You didn’t pick this one."}</strong>
                  {/* Real matches have no preview page until their previews are written. */}
                  {!m.real && (
                    <Link href={`/match/${m.id}`} aria-label={`Match preview: ${m.a.short} v ${m.b.short}`}>
                      Match preview
                    </Link>
                  )}
                </p>
                <PickReason match={m} locked={now !== "open"} />
                <PickProblem matchId={m.id} />
              </div>
            </div>
          );
        })}
        <Finish day={day} eight={eight} />
      </div>
      {share && (
        <div className={styles.share}>
          <ShareCardPreview {...share} title="My takes on the Daily Eight" label="Share my takes" alt={`Share card with my takes: ${picked.map((m) => m[picks[m.id]].short).join(", ")}`} />
        </div>
      )}
    </section>
  );
}

function Finish({ day, eight }: { day: WhichDay; eight: BoardMatch[] }) {
  const { picks, state, left } = useDay(day, eight);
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
      <h3>{title}</h3>
      <p>{text}</p>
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
        {day.practice && done && (
          <button type="button" className={styles.quiet} onClick={() => startAgain(day.id, eight.map((m) => m.id))}>
            Play again
          </button>
        )}
      </div>
    </div>
  );
}
