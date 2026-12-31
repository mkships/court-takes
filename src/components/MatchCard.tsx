import Link from "next/link";
import type { ReactNode } from "react";
import type { BoardMatch, MatchState } from "@/lib/types";
import { Icon } from "./Icon";
import { LocalTime } from "./LocalTime";
import styles from "./MatchCard.module.css";

interface Props {
  match: BoardMatch;
  state: MatchState;
  /** Links to the match's own page. */
  preview?: boolean;
  /** The players, then a `TakePanel`. They stand side by side only on a tablet. `stacked` never does, and can take more below. */
  children: ReactNode;
  stacked?: boolean;
}

/** One match with a clear edge: what it is on top, then the players and what the fan's take means. */
export function MatchCard({ match, state, preview, children, stacked }: Props) {
  const { tour, bestOf, event, round, surface, startsAt } = match;
  return (
    <article className={styles.card} data-stacked={stacked || undefined}>
      <div className={styles.strip}>
        <p className={styles.kind}>
          <b>{tour}</b>, best of {bestOf}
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
          <Link href={`/match/${match.id}`} aria-label={`Match preview: ${match.a.short} v ${match.b.short}`}>
            Match preview
          </Link>
        )}
      </div>
      <div className={styles.body}>{children}</div>
    </article>
  );
}
