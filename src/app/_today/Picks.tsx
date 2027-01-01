"use client";

import { Ball, Ring } from "@/components/Ball";
import { Icon } from "@/components/Icon";
import { LocalTime } from "@/components/LocalTime";
import { Mark } from "@/components/Mark";
import { picksTitle, resultText, startWith, takeCall } from "@/lib/take-text";
import { useDay } from "@/lib/today-state";
import type { BoardMatch } from "@/lib/types";
import type { WhichDay } from "./DailyEight";
import { DayActions } from "./DayActions";
import styles from "./today.module.css";

/** The end of the row of matches: every pick in one list, then how each one went. A tap goes back to the match. */
export function Picks({ day, eight, onGo }: { day: WhichDay; eight: BoardMatch[]; onGo: (to: number) => void }) {
  const { picks, state, left } = useDay(day, eight);
  const picked = eight.filter((m) => picks[m.id]).length;
  const done = eight.every((m) => state(m) === "over");
  const title = picksTitle({ total: eight.length, picked, left, done });
  // The next result to wait for, once there is nothing left to pick.
  const next = !left && picked > 0 && eight.filter((m) => m.real && m.startsAt && state(m) !== "over").sort((x, y) => x.startsAt!.localeCompare(y.startsAt!))[0];
  return (
    <section className={styles.picks}>
      <h2>{title}</h2>
      <ul>
        {eight.map((m, i) => {
          const pick = picks[m.id];
          const now = state(m);
          const { icon, result, title, detail } = takeCall(m, pick, now);
          const other = pick === "a" ? m.b : m.a;
          return (
            <li key={m.id}>
              <button type="button" onClick={() => onGo(i)}>
                {result ? <Mark result={result} /> : pick ? <Ball size={22} /> : now === "open" ? <Ring size={22} /> : <Mark result={undefined} />}
                <span>
                  <b>{pick ? m[pick].short : `${m.a.short} or ${m.b.short}`}</b>
                  <small>{now === "over" ? resultText(m).replaceAll("–", "\u2060–\u2060") : pick ? `to beat ${other.short}` : now === "open" ? "No pick yet" : "No result yet"}</small>
                </span>
                {!pick && now !== "open" && (
                  <span>
                    <b>No pick</b>
                    <small>Picks closed</small>
                  </span>
                )}
                {pick && (
                  <span>
                    <b>
                      {!result && icon && <Icon name={icon} size={18} />}
                      {title}
                    </b>
                    <small>{detail}</small>
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {next && (
        <p className={styles.wait}>
          {startWith(next.a.short)} against {next.b.short} {state(next) === "open" ? <>starts <LocalTime iso={next.startsAt!} show="day" /></> : state(next) === "playing" ? "is under way" : "is about to start"}. Its result will be here within an hour of the last point.
        </p>
      )}
      <DayActions day={day} eight={eight} />
    </section>
  );
}
