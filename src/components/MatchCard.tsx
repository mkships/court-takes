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
  /** The players, then a `TakePanel`. */
  children: ReactNode;
  /** Small enough for a day's eight on one screen, with one short line on top. `lead` marks the match of the day. */
  compact?: boolean;
  lead?: boolean;
}

/** One match with a clear edge: what it is on top, then the players and what the fan's take means. */
export function MatchCard({ match, state, preview, children, compact, lead }: Props) {
  const { tour, bestOf, event, round, surface, startsAt } = match;
  const place = match.real && event && !(compact && lead);
  return (
    <article className={styles.card} data-compact={compact || undefined}>
      <div className={styles.strip}>
        <p className={styles.kind}>
          <b>{tour}</b>
          {lead ? ", match of the day" : !(compact && place) && `, best of ${bestOf}`}
        </p>
        {match.real && event && (
          <p className={styles.place}>
            {place && surface && <Icon name={surface} size={compact ? 16 : 18} />}
            {place && (
              <span>
                {event}, {round.toLowerCase()}
              </span>
            )}
            <b>{state === "over" ? "Finished" : state === "playing" ? "In play" : state === "locked" ? "Picks closed" : startsAt && <LocalTime iso={startsAt} show="day" />}</b>
          </p>
        )}
        {preview && (
          <Link href={`/match/${match.id}`} aria-label={`Match preview: ${match.a.short} v ${match.b.short}`}>
            {compact ? "Preview" : "Match preview"}
          </Link>
        )}
      </div>
      <div>{children}</div>
    </article>
  );
}
