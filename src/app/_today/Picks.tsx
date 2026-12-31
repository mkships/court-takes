"use client";

import { Ball, Ring } from "@/components/Ball";
import { Icon } from "@/components/Icon";
import { Mark } from "@/components/Mark";
import { word } from "@/lib/recap/day";
import { resultText, takeCall } from "@/lib/take-text";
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
  const title = done ? "That’s how it went" : left ? `${left} still to pick` : !picked ? "Picks are closed" : picked === eight.length ? `All ${word(eight.length)} are in` : "Your takes are in";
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
                {result ? <Mark result={result} /> : pick ? <Ball size={22} /> : <Ring size={22} hidden={now !== "open"} />}
                <span>
                  <b>{pick ? m[pick].short : `${m.a.short} or ${m.b.short}`}</b>
                  <small>{now === "over" ? resultText(m).replaceAll("–", "\u2060–\u2060") : pick ? `to beat ${other.short}` : now === "open" ? "No pick yet" : "No pick"}</small>
                </span>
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
      <DayActions day={day} eight={eight} />
    </section>
  );
}
