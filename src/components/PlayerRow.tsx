import type { ReactNode } from "react";
import type { MatchPlayer } from "@/lib/types";
import { Flag } from "./Flag";
import { PlayerPhoto } from "./PlayerPhoto";
import styles from "./PlayerRow.module.css";

/** "Seed 12, UKR". */
export const playerDetail = (p: Pick<MatchPlayer, "seed" | "country">) => [p.seed && `Seed ${p.seed}`, p.country].filter(Boolean).join(", ");

export interface PlayerStat {
  label: string;
  value: string | number;
}

interface Props {
  player: MatchPlayer;
  /** Stands first, such as a ball for a pick. */
  mark?: ReactNode;
  /** Stands last, such as a chance or a score. */
  value?: ReactNode;
  /** The favourite before a match, the winner after it. */
  strong?: boolean;
  /** The fan picked this player. */
  mine?: boolean;
  lost?: boolean;
  /** Numbers about this player, in the small line under the name. */
  stats?: PlayerStat[];
  /** Lower, for a day's eight on one screen. */
  tight?: boolean;
}

/** One player in a match: face, name, a small detail and a number. Two of these, one above the other, make a match. */
export function PlayerRow({ player, mark, value, strong, mine, lost, stats, tight }: Props) {
  return (
    <span className={styles.row} data-mine={mine || undefined} data-lost={lost || undefined} data-tight={tight || undefined}>
      {mark}
      <PlayerPhoto player={player} className={tight ? styles.face : undefined} />
      <span className={styles.who} data-stats={!!stats?.length || undefined}>
        <span className={styles.name}>
          <Flag country={player.country} />
          {player.name}
        </span>
        {stats?.length ? (
          <>
            <span className={styles.detail} data-seed={player.seed ? true : undefined}>
              {player.seed && `Seed ${player.seed}`}
              <span className={styles.country}>
                {player.seed && player.country && ", "}
                {player.country}
              </span>
            </span>
            <span className={styles.stats}>
              {stats.map(({ label, value }) => (
                <span key={label}>
                  <i>{label}</i> {value}
                </span>
              ))}
            </span>
          </>
        ) : (
          <span className={styles.detail}>{playerDetail(player)}</span>
        )}
      </span>
      {value !== undefined && (
        <span className={styles.value} data-strong={strong || undefined}>
          {value}
        </span>
      )}
    </span>
  );
}
