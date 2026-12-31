import Link from "next/link";
import { Mark } from "@/components/Mark";
import { ScoreCourt } from "@/components/ScoreCourt";
import { longDay, word } from "@/lib/recap/day";
import { betterTour, type MyDay, type MyRecord, type Slot } from "@/lib/record/mine";
import { percent } from "@/lib/record/model";
import type { Tally } from "@/lib/scoring";
import styles from "./record.module.css";

const NEWEST = 14;
const points = (n: number) => `${n.toLocaleString("en-GB")} points`;

export function MineView({ record }: { record: MyRecord | null }) {
  if (!record || record.days.length === 0)
    return (
      <div className={styles.empty}>
        <h2>No takes yet</h2>
        <p>Pick a match and your record starts, right beside the model’s. You don’t need an account.</p>
        <Link href="/" className={styles.cta}>
          Make my takes
        </Link>
      </div>
    );
  const { mine, model, days } = record;
  const gap = mine.right - model.right;
  const [newest, older] = [days.slice(0, NEWEST), days.slice(NEWEST)];
  const line = mine.of === 0 ? "Your first results are on their way." : gap === 0 ? "Level with the model." : gap > 0 ? `You lead the model by ${word(gap)}.` : `The model leads you by ${word(-gap)}.`;
  return (
    <div className={styles.two}>
      <div>
        <ScoreCourt
          label="My Takes against the Model’s Take"
          left={{ label: "My Takes", figure: String(mine.right), detail: points(mine.points) }}
          right={{ label: "Model’s Take", figure: String(model.right), detail: points(model.points) }}
          leftAhead={gap > 0}
          line={line}
          detail={mine.of ? `On the same ${mine.of} matches: ${percent(mine.right, mine.of)}% against ${percent(model.right, model.of)}%` : null}
        />
        <section aria-labelledby="days" className={styles.days}>
          <h2 id="days">Day by day</h2>
          <DayList days={newest} />
          {older.length > 0 && (
            <details className={styles.day}>
              <summary>
                <strong>Older days</strong>
                <span>{older.length}</span>
              </summary>
              <DayList days={older} />
            </details>
          )}
        </section>
      </div>
      <Highlights record={record} />
    </div>
  );
}

function DayList({ days }: { days: MyDay[] }) {
  return (
    <ol className={styles.dayList}>
      {days.map((d) => (
        <li key={d.day}>
          <p>
            <strong>{longDay(d.day)}</strong>
            <Link href={`/recap/${d.day}`} aria-label={`Recap of ${longDay(d.day)}`}>
              Recap
            </Link>
          </p>
          <Line label="My Takes" slots={d.mine} total={d.mineTotal} ahead={d.mineTotal.right > d.modelTotal.right} />
          <Line label="Model" slots={d.model} total={d.modelTotal} ahead={d.modelTotal.right > d.mineTotal.right} />
        </li>
      ))}
    </ol>
  );
}

function Line({ label, slots, total, ahead }: { label: string; slots: Slot[]; total: Tally; ahead: boolean }) {
  return (
    <div className={styles.line} data-ahead={ahead ? "" : undefined}>
      <span>{label}</span>
      <span className={styles.marks}>
        {slots.map((s, i) => (
          <Mark key={i} result={s} />
        ))}
      </span>
      <span className={styles.right}>{total.right}</span>
      <span className={styles.pts}>{points(total.points)}</span>
    </div>
  );
}

function Highlights({ record }: { record: MyRecord }) {
  const { hotTakes, best, tours } = record;
  const better = betterTour(record);
  if (!hotTakes.of && !best && !better) return null;
  const other = better === "ATP" ? "WTA" : "ATP";
  return (
    <section aria-labelledby="standout" className={styles.highlights}>
      <h2 id="standout">Where you stand out</h2>
      {hotTakes.of > 0 && (
        <div>
          <h3>Hot Takes landed</h3>
          <p className="figures">
            {hotTakes.right} of {hotTakes.of}
          </p>
          <p>{hotTakes.right ? "Each one is a match you read better than the model." : "None yet. The model has had the better of these."}</p>
        </div>
      )}
      {best && (
        <div>
          <h3>Best call</h3>
          <p className="figures">{best.points} points</p>
          <p>
            {best.winner} over {best.loser} on {longDay(best.day)}, at {best.chance}%.
          </p>
        </div>
      )}
      {better && (
        <div>
          <h3>Your better tour is {better}</h3>
          <p className="figures">
            {tours[better].right} of {tours[better].of}
          </p>
          <p>
            On {other} matches you have {tours[other].right} of {tours[other].of}.
          </p>
        </div>
      )}
    </section>
  );
}
