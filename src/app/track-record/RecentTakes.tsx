import { PillLink } from "@/components/Pill";
import { Ball } from "@/components/Ball";
import panel from "@/components/CourtPanel.module.css";
import { Mark } from "@/components/Mark";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import type { currentFan } from "@/lib/account/session";
import { dayName } from "@/lib/format";
import { addDays } from "@/lib/leaderboard/period";
import { chanceOf, modelPick, otherSide, pointsFor, settle, tally } from "@/lib/scoring";
import { REASONS } from "@/lib/takes/reasons";
import type { DayMark, streakOf, Take } from "@/lib/takes/server";
import styles from "./recent.module.css";

/** The last two weeks of a fan's picks, from the Monday in `from`, and the streak they make. */
export interface Recent {
  fan: NonNullable<Awaited<ReturnType<typeof currentFan>>>;
  streak: Awaited<ReturnType<typeof streakOf>>;
  from: string;
  takes: Take[];
}

export function Streak({ fan, streak, from }: Recent) {
  return (
    <section className={panel.panel}>
      <div className={styles.streakHead}>
        <h2>{streak.current}-day streak</h2>
        {streak.best > streak.current && <p>Your best is {streak.best} days</p>}
      </div>
      <Calendar from={from} marks={streak.marks} />
      <p className={styles.rule}>A day counts once you make a pick, right or wrong. Days without matches never break it.</p>
      {fan.guest && (
        <PillLink onward href="/sign-in" className={styles.keep}>
          Add a free account to keep it
        </PillLink>
      )}
    </section>
  );
}

export function RecentTakes({ takes }: Recent) {
  const days = [...new Set(takes.map((take) => take.day))];
  if (!days.length) return <p>No picks in the last two weeks. The next Daily Takes are a good place to start.</p>;
  return (
    <div className={styles.days}>
      {days.map((day) => (
        <Day key={day} day={day} takes={takes.filter((take) => take.day === day)} />
      ))}
    </div>
  );
}

function Calendar({ from, marks }: { from: string; marks: DayMark[] }) {
  const states = new Map(marks.map((mark) => [mark.day, mark.state]));
  const said = { picked: "picked", missed: "no picks", open: "still open", none: "no matches" };
  return (
    <ol aria-label="The last two weeks" className={styles.calendar}>
      {Array.from({ length: 14 }, (_, i) => {
        const day = addDays(from, i);
        const state = states.get(day) ?? "none";
        return (
          <li key={day}>
            {i < 7 && <span aria-hidden="true">{dayName(day, { weekday: "short" })}</span>}
            {state === "picked" ? <Ball size={26} /> : <span aria-hidden="true" className={styles.mark} data-state={state} />}
            <span aria-hidden="true">{Number(day.slice(8))}</span>
            <span className="srOnly">
              {dayName(day)}: {said[state]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Day({ day, takes }: { day: string; takes: Take[] }) {
  const mine = new Map(takes.map((take) => [take.match.id, take.side]));
  const matches = takes.map((take) => take.match);
  const you = tally(matches, (match) => mine.get(match.id));
  const model = tally(matches, modelPick);
  return (
    <section className={styles.day}>
      <div className={styles.dayHead}>
        <h2>{dayName(day)}</h2>
        <p>
          {you.of ? `${you.right} of ${you.of} right, CourtTake AI ${model.right}` : `${takes.length} picked, no results yet`}
          {you.of > 0 && (
            <PillLink small href={`/recap/${day}`} aria-label={`Recap of ${dayName(day)}`}>
              Recap
            </PillLink>
          )}
        </p>
      </div>
      <table className={styles.table}>
        <thead className="srOnly">
          <tr>
            <th scope="col">Result</th>
            <th scope="col">Your pick</th>
            <th scope="col">Points</th>
          </tr>
        </thead>
        <tbody>
          {takes.map(({ match, side, reason, inEight }) => {
            const { result, points } = settle(match, side);
            return (
              <tr key={match.id} data-result={result}>
                <td>
                  <Result result={result} />
                </td>
                <th scope="row">
                  <span className={styles.pick}>
                    <PlayerPhoto player={match[side]} size={40} />
                    <span>
                      <b>{match[side].short}</b>
                      <small>
                        over {match[otherSide(side)].short}
                        {!inEight && ", extra pick"}
                      </small>
                      {reason && <small>Your reason: {REASONS[reason].toLowerCase()}</small>}
                    </span>
                  </span>
                </th>
                <td>
                  {result === "pending" ? (
                    `${pointsFor(chanceOf(match, side))} if right`
                  ) : result === "void" ? (
                    "Doesn’t count"
                  ) : (
                    <span className="figures">{points}</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
        {you.of > 0 && (
          <tfoot>
            <tr>
              <td />
              <th scope="row">Points</th>
              <td className="figures">{you.points.toLocaleString("en")}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </section>
  );
}

function Result({ result }: { result: ReturnType<typeof settle>["result"] }) {
  if (result === "right" || result === "wrong") return <Mark result={result} />;
  return <span className="srOnly">{result === "void" ? "Void" : "Not played yet"}</span>;
}
