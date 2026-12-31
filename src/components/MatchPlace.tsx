import type { BoardMatch, MatchState } from "@/lib/types";
import { LocalTime } from "./LocalTime";
import styles from "./MatchPlace.module.css";

/** Where and when a real match is played: its tournament and round, then its start time or how far it has got. Draws nothing on a practice day, or on the match's own page, whose heading says it. */
export function MatchPlace({ match, state }: { match: BoardMatch; state: MatchState }) {
  if (!match.real || !match.event) return null;
  return (
    <p className={styles.place}>
      <i data-surface={match.surface} aria-hidden="true" />
      <span className={styles.event}>
        {match.event}, {match.tour} {match.round.toLowerCase()}
      </span>
      <strong>{state === "over" ? "Finished" : state === "playing" ? "In play" : state === "locked" ? "Picks closed" : match.startsAt && <LocalTime iso={match.startsAt} show="day" />}</strong>
    </p>
  );
}
