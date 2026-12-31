"use client";

import { plural } from "@/lib/format";
import { chanceOf, modelPick, pointsFor, tally } from "@/lib/scoring";
import { useDay } from "@/lib/today-state";
import type { BoardMatch, Side } from "@/lib/types";
import type { WhichDay } from "./DailyEight";
import styles from "./today.module.css";

/** Before the first result: what each side stands to win. After it: what each side has won. */
export function Scoreboard({ day, eight }: { day: WhichDay; eight: BoardMatch[] }) {
  const { picks, state } = useDay(day, eight);
  const over = eight.filter((m) => state(m) === "over");
  const toPlay = eight.length - over.length;

  const line = (pickFor: (m: BoardMatch) => Side | undefined) => {
    if (over.length) {
      const { right, points } = tally(over, pickFor);
      return { note: `${right} right`, points };
    }
    const picked = eight.filter(pickFor);
    return { note: `${picked.length} ${plural(picked.length, "pick")}`, points: picked.reduce((sum, m) => sum + pointsFor(chanceOf(m, pickFor(m)!)), 0) };
  };
  const you = line((m) => picks[m.id]);
  const model = line(modelPick);

  const gap = you.points - model.points;
  const lead = Math.abs(gap);
  let verdict = "Points if every pick is right.";
  if (toPlay && over.length) verdict = `${gap ? `You’re ${lead} ${plural(lead, "point")} ${gap > 0 ? "ahead" : "behind"}` : "You’re level"}, with ${toPlay} to play.`;
  else if (over.length) verdict = gap > 0 ? `You beat the model by ${lead} ${plural(lead, "point")}.` : gap < 0 ? `The model won by ${lead} ${plural(lead, "point")}.` : "You and the model finished level.";

  return (
    <section aria-label="You against the model" className={styles.board}>
      <h2>You against the model</h2>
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
    </section>
  );
}
