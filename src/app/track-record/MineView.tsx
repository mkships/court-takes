import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { PillLink } from "@/components/Pill";
import button from "@/components/Button.module.css";
import { Mark } from "@/components/Mark";
import { ScorePanel } from "@/components/ScorePanel";
import { longDay, word } from "@/lib/recap/day";
import { REASONS, TRUSTING } from "@/lib/takes/reasons";
import { betterTour, provenReasons, type MyDay, type MyRecord, type Slot } from "@/lib/record/mine";
import { percent } from "@/lib/record/model";
import type { Tally } from "@/lib/scoring";
import { RecentTakes, Streak, type Recent } from "./RecentTakes";
import { Toggle } from "./Toggle";
import styles from "./record.module.css";

const NEWEST = 14;
const points = (n: number) => `${n.toLocaleString("en-GB")} points`;

/** The fan against the model, their streak, where they stand out, every pick of the last two weeks, then the days before that. */
export function MineView({ record, recent }: { record: MyRecord | null; recent: Recent | null }) {
  const played = record?.days.length ? record : null;
  if (!played && !recent)
    return (
      <div className={styles.empty}>
        <h2>No takes yet</h2>
        <p>Pick a match and your record starts, right beside CourtTake AI’s. You don’t need an account. Practice picks don’t count.</p>
        <Link href="/" className={button.main}>
          Make my takes
          <Icon name="arrow" size={18} />
        </Link>
      </div>
    );
  const earlier = played?.days.filter((d) => !recent || d.day < recent.from) ?? [];
  const [newest, older] = [earlier.slice(0, NEWEST), earlier.slice(NEWEST)];
  return (
    <div className={styles.mine} data-new={!played || undefined}>
      {played && <Score record={played} />}
      {recent && <Streak {...recent} />}
      {played && <Highlights record={played} />}
      <div className={styles.takes}>
        {recent && <RecentTakes {...recent} />}
        {newest.length > 0 && (
          <section aria-labelledby="days">
            <h2 id="days">{recent ? "Earlier days" : "Day by day"}</h2>
            <DayList days={newest} />
            {older.length > 0 && (
              <details className={styles.day}>
                <summary>
                  <strong>Older days</strong>
                  <span>{older.length}</span>
                  <Toggle />
                </summary>
                <DayList days={older} />
              </details>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function Score({ record: { mine, model } }: { record: MyRecord }) {
  const gap = mine.right - model.right;
  const line = mine.of === 0 ? "Your first results are on their way." : gap === 0 ? "Level with CourtTake AI." : gap > 0 ? `You lead CourtTake AI by ${word(gap)}.` : `CourtTake AI leads you by ${word(-gap)}.`;
  return (
    <ScorePanel
      label="My Takes against CourtTake AI"
      left={{ label: "My Takes", figure: String(mine.right), detail: points(mine.points), mine: true }}
      right={{ label: "CourtTake AI", figure: String(model.right), detail: points(model.points) }}
      leftAhead={gap > 0}
      line={line}
      detail={mine.of ? `On the same ${mine.of} matches: ${percent(mine.right, mine.of)}% against ${percent(model.right, model.of)}%` : null}
    />
  );
}

function DayList({ days }: { days: MyDay[] }) {
  return (
    <ol className={styles.dayList}>
      {days.map((d) => (
        <li key={d.day}>
          <p>
            <strong>{longDay(d.day)}</strong>
            <PillLink small href={`/recap/${d.day}`} aria-label={`Recap of ${longDay(d.day)}`}>
              Recap
            </PillLink>
          </p>
          <Line mine label="My Takes" slots={d.mine} total={d.mineTotal} ahead={d.mineTotal.right > d.modelTotal.right} />
          <Line label="CourtTake AI" slots={d.model} total={d.modelTotal} ahead={d.modelTotal.right > d.mineTotal.right} />
        </li>
      ))}
    </ol>
  );
}

function Line({ label, slots, total, ahead, mine }: { mine?: boolean; label: string; slots: Slot[]; total: Tally; ahead: boolean }) {
  return (
    <div className={styles.line} data-ahead={ahead || undefined} data-mine={mine || undefined}>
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
  const [trusted, ...others] = provenReasons(record);
  if (!hotTakes.of && !best && !better && !trusted) return null;
  const other = better === "ATP" ? "WTA" : "ATP";
  return (
    <section aria-labelledby="standout" className={styles.highlights}>
      <h2 id="standout">Where you stand out</h2>
      {hotTakes.of > 0 && (
        <Standout icon="hotTake">
          <h3>{hotTakes.right ? `You landed ${hotTakes.right} of ${hotTakes.of} Hot Takes.` : `${hotTakes.of === 1 ? "Your one Hot Take hasn’t" : `None of your ${hotTakes.of} Hot Takes has`} landed yet.`}</h3>
          <p>{hotTakes.right ? "Each one is a match you read better than CourtTake AI." : "CourtTake AI has had the better of these."}</p>
        </Standout>
      )}
      {best && (
        <Standout icon="points">
          <h3>
            Your best call was {best.winner} over {best.loser}, for {best.points} points.
          </h3>
          <p>
            CourtTake AI gave {best.winner} {best.chance}% on {longDay(best.day)}.
          </p>
        </Standout>
      )}
      {trusted && (
        <Standout icon={trusted.reason}>
          <h3>
            You’re {trusted.right} of {trusted.of} when you {TRUSTING[trusted.reason]}.
          </h3>
          <p>{others.length ? `${others.map(({ reason, right, of }) => `${REASONS[reason]}: ${right} of ${of}`).join(". ")}.` : "Your other reasons show here after five results each."}</p>
        </Standout>
      )}
      {better && (
        <Standout icon="matches">
          <h3>You read the {better} better.</h3>
          <p>
            You have {tours[better].right} of {tours[better].of} right there, against {tours[other].right} of {tours[other].of} on the {other}.
          </p>
        </Standout>
      )}
    </section>
  );
}

/** One line of it, with the icon of what it is about: the same ones fans know from Today and the tabs. */
function Standout({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <article>
      <Icon name={icon} size={22} />
      <div>{children}</div>
    </article>
  );
}
