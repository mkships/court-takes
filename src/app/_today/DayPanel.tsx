"use client";

import Link from "next/link";
import { Ball, Ring } from "@/components/Ball";
import { ShareDialog } from "@/components/ShareDialog";
import { plural } from "@/lib/format";
import { word } from "@/lib/recap/day";
import { chanceOf, isHotTake, modelPick, pointsFor, tally } from "@/lib/scoring";
import { listOf } from "@/lib/take-text";
import { reveal, startAgain } from "@/lib/takes";
import { useDay } from "@/lib/today-state";
import type { BoardMatch, Side } from "@/lib/types";
import type { WhichDay } from "./DailyEight";
import { howItWorks } from "./how-it-works";
import styles from "./today.module.css";

/** One ball for each match of the day. They fill from the left as the fan picks. */
export function Meter({ picked, of }: { picked: number; of: number }) {
  return (
    <p className={styles.meter} aria-live="polite">
      <span className={styles.balls} aria-hidden="true">
        {Array.from({ length: of }, (_, i) => (i < picked ? <Ball key={i} size={18} drop /> : <Ring key={i} size={18} />))}
      </span>
      <b>
        {picked} of {of}
        <span className="srOnly"> picked</span>
      </b>
    </p>
  );
}

/**
 * How the fan's day is going, beside the picks: how many are in, the points against the model, and what to do next.
 * Before the first result the points are what each side stands to win, and after it what each side has won.
 */
export function DayPanel({ day, eight }: { day: WhichDay; eight: BoardMatch[] }) {
  const { picks, state, left, share } = useDay(day, eight);
  const over = eight.filter((m) => state(m) === "over");
  const toPlay = eight.length - over.length;
  const done = !toPlay;
  const picked = eight.filter((m) => picks[m.id]);
  const hotTakes = picked.filter((m) => isHotTake(m, picks[m.id])).map((m) => m[picks[m.id]].short);

  const line = (pickFor: (m: BoardMatch) => Side | undefined) => {
    if (over.length) {
      const { right, points } = tally(over, pickFor);
      return { note: `${right} right`, points };
    }
    const mine = eight.filter(pickFor);
    return { note: `${mine.length} ${plural(mine.length, "pick")}`, points: mine.reduce((sum, m) => sum + pointsFor(chanceOf(m, pickFor(m)!)), 0) };
  };
  const you = line((m) => picks[m.id]);
  const model = line(modelPick);

  const gap = you.points - model.points;
  const lead = Math.abs(gap);
  let verdict = "Points if every pick is right.";
  if (toPlay && over.length) verdict = `${gap ? `You’re ${lead} ${plural(lead, "point")} ${gap > 0 ? "ahead" : "behind"}` : "You’re level"}, with ${toPlay} to play.`;
  else if (done) verdict = gap > 0 ? `You beat the model by ${lead} ${plural(lead, "point")}.` : gap < 0 ? `The model won by ${lead} ${plural(lead, "point")}.` : "You and the model finished level.";

  let next = "";
  if (done) next = day.practice ? "These are the real results from January." : "The next eight open 12 hours before their first match.";
  else if (!left && !picked.length) next = "Picks are closed. The next eight open 12 hours before their first match.";
  else if (!left) next = `${picked.length === eight.length ? `All ${word(eight.length)} are in. ` : ""}${hotTakes.length ? `Your Hot Takes: ${listOf(hotTakes)}.` : "No Hot Takes today. You went with the model."}`;

  return (
    <section aria-label="Your day against the model" className={styles.board}>
      <h2>The Daily Eight</h2>
      <Meter picked={picked.length} of={eight.length} />
      <p>{next || <span className={styles.how}>{howItWorks(day.practice)}</span>}</p>
      <dl>
        {([["You", you], ["Model’s Take", model]] as const).map(([name, score], i) => (
          <div key={name} data-mine={i === 0 || undefined}>
            <dt>
              {name}
              <small>{score.note}</small>
            </dt>
            <dd>{score.points}</dd>
          </div>
        ))}
      </dl>
      <p aria-live="polite">{verdict}</p>
      <div className={styles.actions}>
        {day.practice && !done && !left && (
          <button type="button" className={styles.main} onClick={() => reveal(day.id)}>
            See what happened
          </button>
        )}
        {over.length > 0 && (
          <Link href={`/recap/${day.practice ? "practice" : day.id}`} className={done ? styles.main : styles.quiet}>
            {done ? "See the full recap" : "See the recap so far"}
          </Link>
        )}
        {share && (
          <ShareDialog
            {...share}
            className={over.length || day.practice ? styles.quiet : styles.main}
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
    </section>
  );
}
