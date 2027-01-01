import type { ReactNode } from "react";
import type { BoardMatch, MatchState } from "@/lib/types";
import { Icon } from "./Icon";
import { LocalTime } from "./LocalTime";
import { PillLink } from "./Pill";
import styles from "./MatchCard.module.css";

interface Props {
  match: BoardMatch;
  state: MatchState;
  /** Links to the match's own page. */
  preview?: boolean;
  /** The match of the day. */
  lead?: boolean;
  children: ReactNode;
}

/** One match with a clear edge: what it is on top, then the players and what the fan's take means. */
export function MatchCard({ match, state, preview, lead, children }: Props) {
  const { tour, bestOf, event, round, surface, startsAt } = match;
  return (
    <article className={styles.card}>
      <div className={styles.strip}>
        <p className={styles.kind}>
          <b>{tour}</b>, best of {bestOf}
          {lead && ". Match of the day"}
        </p>
        {match.real && event && (
          <p className={styles.place}>
            {surface && <Icon name={surface} size={18} />}
            <span>
              {event}, {round.toLowerCase()}
            </span>
            <b>{state === "over" ? "Finished" : state === "playing" ? "In play" : state === "locked" ? "Picks closed" : startsAt && <LocalTime iso={startsAt} show="day" />}</b>
          </p>
        )}
        {preview && (
          <PillLink small className={styles.preview} href={`/match/${match.id}`} aria-label={`Match preview: ${match.a.short} v ${match.b.short}`}>
            Preview
          </PillLink>
        )}
      </div>
      <div>{children}</div>
    </article>
  );
}
