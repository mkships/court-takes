import Link from "next/link";
import type { NamedResult } from "@/lib/players/read";
import { roundName, showScore } from "@/lib/players/results";
import styles from "./Results.module.css";

const COURT = { hard: "Hard court", clay: "Clay", grass: "Grass" };

/** A won or lost match. The words are for screen readers, the shape for everyone else. */
export function WonMark({ won }: { won: boolean }) {
  return (
    <span className={styles.mark} data-won={won}>
      <span className="srOnly">{won ? "Won" : "Lost"}</span>
      <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d={won ? "M3 8.5 6.5 12 13 4.5" : "m4 4 8 8M12 4l-8 8"} />
      </svg>
    </span>
  );
}

/**
 * Results in rows, newest first. With `player`, each is a win or a loss for them against the
 * player named, and the score is from their side. Without it, the row names the winner.
 */
export function Results({ results, player }: { results: NamedResult[]; player?: string }) {
  return (
    <ul className={styles.results} data-plain={!player || undefined}>
      {results.map((r) => {
        const won = r.winner === player;
        const id = player && won ? r.loser : r.winner;
        const named = r.opponents[id]!;
        return (
          <li key={`${r.date} ${r.event} ${r.round} ${id} ${r.score}`}>
            {player && <WonMark won={won} />}
            <span className={styles.who}>
              {player && named.known ? <Link href={`/player/${id}`} prefetch={false}>{named.name}</Link> : named.name}
            </span>
            <span className={styles.score}>{r.walkover ? "Walkover" : showScore(r.score, !!player && !won)}</span>
            <span className={styles.where}>
              <i data-surface={r.surface ?? "none"} title={r.surface ? COURT[r.surface] : undefined} />
              <span>
                {r.event}, {roundName(r.round).toLowerCase()}
              </span>
            </span>
            {/* Only some sources have the match's own day, so a month could be the wrong one. */}
            <span className={styles.year}>{r.season}</span>
          </li>
        );
      })}
    </ul>
  );
}
