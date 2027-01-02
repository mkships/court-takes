"use client";

import { useEffect, useRef, useState } from "react";
import { chanceOf, pointsFor, settle } from "@/lib/scoring";
import { takeFeedback } from "@/lib/take-text";
import { reasonsThen } from "@/lib/takes/reasons";
import { setReason, useTakes, wasJustPicked } from "@/lib/takes";
import type { BoardMatch, MatchState, Side } from "@/lib/types";
import { Ball } from "./Ball";
import { Icon } from "./Icon";
import { LocalTime } from "./LocalTime";
import { Mark } from "./Mark";
import { PickProblem } from "./PickProblem";
import { ReasonChoices, TwoReasons } from "./PickReason";
import styles from "./TakePanel.module.css";

/**
 * Under the court. The left says what to do, then what the pick means, and then sets the fan's reason over CourtTake AI's. The right has
 * what a right pick on each player earns, with the fan's pick marked there. The line along the bottom is CourtTake AI's own sentence,
 * which gives its place to the question "Why?" while the fan is choosing. Every state fills the same height, so nothing moves on a tap.
 */
export function TakePanel({ match, state }: { match: BoardMatch; state: MatchState }) {
  const { picks, reasons } = useTakes();
  const [changing, setChanging] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const pick = picks[match.id] as Side | undefined;
  const reason = reasons[match.id];
  const { icon, result, title, says, kind } = takeFeedback(match, pick, state);
  const over = state === "over";
  const open = state === "open";
  const winner = over ? match.outcome?.winner : undefined;
  const asking = open && !!pick && (!reason || changing);
  const answered = !!pick && !!reason && !over && !asking;

  // The button that was pressed is gone, so focus goes to what took its place.
  useEffect(() => {
    if (moved.current) panel.current?.querySelector<HTMLElement>("[data-next]")?.focus({ preventScroll: true });
    moved.current = false;
  }, [asking]);
  const turn = (to: boolean) => {
    moved.current = true;
    setChanging(to);
  };

  return (
    <div ref={panel} className={styles.panel} data-answered={answered || undefined} data-asking={asking || undefined}>
      <div className={styles.words}>
        <p className={styles.call} data-picked={(pick && !result) || undefined} aria-live="polite">
          {result ? <Mark result={result} /> : icon && <Icon name={icon} size={22} />}
          <b>{title}</b>
        </p>
        <p className={styles.says}>{says}</p>
        <div className={styles.detail}>
          {answered ? (
            <TwoReasons match={match} pick={pick} reason={reason} onChange={open ? () => turn(true) : undefined} />
          ) : (
            <p className={styles.note}>
              {over && kind}
              {open && (match.real && match.startsAt ? <>Picks close <LocalTime iso={match.startsAt} show="day" />. You can change yours until then.</> : "A practice round, so you can change your pick at any time.")}
            </p>
          )}
          <PickProblem matchId={match.id} />
        </div>
      </div>
      <div className={styles.worth}>
        <p>{over ? "A right pick earned" : "A right pick earns"}</p>
        <ul>
          {(["a", "b"] as const).map((side) => (
            <li key={side} data-picked={(pick === side && !over) || undefined} data-lost={(winner && winner !== side) || undefined}>
              <span>
                <i>{match[side].short}</i>
                {pick === side && (over ? <Mark result={settle(match, side).result} size={18} /> : <Ball size={16} drop={wasJustPicked(match.id)} />)}
                {pick === side && <span className="srOnly">, your pick</span>}
              </span>
              <b>{pointsFor(chanceOf(match, side))}</b>
            </li>
          ))}
        </ul>
      </div>
      <div className={styles.why}>
        {asking ? (
          <ReasonChoices
            name={match[pick].short}
            reason={reason}
            onChoose={(to) => {
              setReason(match, to);
              turn(false);
            }}
          />
        ) : (
          <p>{over && pick && reason ? reasonsThen(match, pick, reason) : match.why}</p>
        )}
      </div>
    </div>
  );
}
