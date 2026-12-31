import type { CSSProperties } from "react";
import { Ball } from "@/components/Ball";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import type { Side } from "@/lib/types";
import { sideName, type Matchup } from "@/lib/what-if/matchup";
import type { Reason } from "@/lib/what-if/story";
import styles from "./Rally.module.css";

/** How high on the court each shot lands, so that two chances close together never cover each other. */
const HEIGHTS = [22, 78, 50];

/**
 * The chance as a rally. The court is 100% wide, so the net is 50-50 and the favourite pushes the ball into the other
 * half. Each reason is one shot, and the last ball lies where the chance is. The words beside it say the same.
 */
export function Rally({ matchup, reasons, chance }: { matchup: Matchup; reasons?: Reason[]; chance: number }) {
  const lead: Side = chance >= 50 ? "a" : "b";
  const shots = (reasons ?? []).map((r, i) => ({ after: r.after, x: lead === "a" ? r.after : 100 - r.after, y: HEIGHTS[i] }));
  const path = [{ x: 50, y: 50 }, ...shots];
  const last = path[path.length - 1];
  const at = Object.fromEntries(path.flatMap((p, i) => [[`--x${i}`, `${p.x}%`], [`--y${i}`, `${p.y}%`]]));

  const player = (side: Side) => (
    <div className={styles.player} data-side={side}>
      <PlayerPhoto player={matchup[side].player} size={88} className={styles.photo} />
      <span>
        <b>{reasons ? `${side === "a" ? chance : 100 - chance}%` : "–"}</b>
        <span>{sideName(matchup, side)}</span>
      </span>
    </div>
  );

  return (
    <div className={styles.frame} data-surface={matchup.surface} data-played={reasons ? "" : undefined} style={at as CSSProperties} aria-hidden="true">
      {player("a")}
      <div className={styles.court}>
        <span className={styles.ground} style={{ width: `${last.x}%` }} />
        <span className={styles.lines}>
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className={styles.net} />
        <svg className={styles.path} viewBox="0 0 100 100" preserveAspectRatio="none">
          {shots.map((s, i) => (
            <line key={i} x1={path[i].x} y1={path[i].y} x2={s.x} y2={s.y} />
          ))}
        </svg>
        {shots.map((s, i) => (
          <span key={i} className={styles.shot} data-shot={i + 1} data-left={s.x > 74 || (s.x < 50 && s.x >= 26) || undefined} style={{ left: `${s.x}%`, top: `${s.y}%` }}>
            <i />
            <b>{s.after}%</b>
          </span>
        ))}
        <span className={styles.ball}>
          <Ball size={30} />
        </span>
      </div>
      {player("b")}
    </div>
  );
}
