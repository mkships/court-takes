"use client";

import Link from "next/link";
import { MatchCard } from "@/components/MatchCard";
import { PickRows } from "@/components/PickRow";
import { ShareCardPreview } from "@/components/ShareCardPreview";
import { TakePanel } from "@/components/TakePanel";
import { pairTours } from "@/lib/pair-tours";
import { word } from "@/lib/recap/day";
import { isHotTake } from "@/lib/scoring";
import { listOf } from "@/lib/take-text";
import { reveal, startAgain } from "@/lib/takes";
import { useDay } from "@/lib/today-state";
import type { BoardMatch, Day } from "@/lib/types";
import { Balls } from "./Progress";
import styles from "./today.module.css";

export type WhichDay = Pick<Day, "id" | "practice">;

/** Every match of the eight after the match of the day, two side by side on a computer. What to do next takes the last place. */
export function DailyEight({ day, eight }: { day: WhichDay; eight: BoardMatch[] }) {
  const { picks, state, share } = useDay(day, eight);
  const rest = pairTours(eight.slice(1));
  const picked = eight.filter((m) => picks[m.id]);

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
      <div>
        <h3>{title}</h3>
        <p>{text}</p>
      </div>
      {left > 0 && picked.length + left === eight.length && <Balls eight={eight} picked={picked.length} />}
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
