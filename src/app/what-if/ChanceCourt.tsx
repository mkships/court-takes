import { Ball } from "@/components/Ball";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import type { Side } from "@/lib/types";
import { sideName, type Matchup } from "@/lib/what-if/matchup";
import styles from "./ChanceCourt.module.css";

/**
 * The chance as one shot. The court is 100% wide, so the net is 50-50 and the ball lies deeper in the underdog's half
 * the clearer the favourite is. It has that one number only: the steps to it are in words below.
 */
export function ChanceCourt({ matchup, chance }: { matchup: Matchup; chance?: number }) {
  const at = `${chance ?? 50}%`;
  const player = (side: Side) => (
    <div className={styles.player} data-side={side}>
      <PlayerPhoto player={matchup[side].player} size={88} className={styles.photo} />
      <span>
        <b>{chance === undefined ? "–" : `${side === "a" ? chance : 100 - chance}%`}</b>
        <span>{sideName(matchup, side)}</span>
      </span>
    </div>
  );

  return (
    <div className={styles.frame} data-surface={matchup.surface} data-played={chance === undefined ? undefined : ""} aria-hidden="true">
      {player("a")}
      <div className={styles.court}>
        <span className={styles.ground} style={{ width: at }} />
        <span className={styles.lines}>
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className={styles.net} />
        <span className={styles.ball} style={{ left: at }}>
          <Ball size={34} />
        </span>
      </div>
      {player("b")}
    </div>
  );
}
