import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import type { BoardRow } from "@/lib/matches/board";
import { highlights } from "@/lib/matches/highlights";
import { chanceOf, otherSide } from "@/lib/scoring";
import type { MatchPlayer } from "@/lib/types";
import { cardId } from "./MatchTake";
import styles from "./DayHighlights.module.css";

/** The two things worth knowing about a day before reading its list. Each leads to its match. */
export function DayHighlights({ rows }: { rows: BoardRow[] }) {
  const day = highlights(rows);
  if (!day) return null;
  if (day.kind === "ahead") {
    const { closest: c, surest: s, favourite: f } = day;
    return (
      <div className={styles.panel}>
        <Item icon="coinFlip" label="Closest call" row={c} players={[c.a, c.b]} title={`${c.a.short} v ${c.b.short}`}>
          {c.chanceA}% against {100 - c.chanceA}%
        </Item>
        <Item icon="withModel" label="Model’s surest pick" row={s} players={[s[f]]} title={s[f].short}>
          {chanceOf(s, f)}% to beat {s[otherSide(f)].short}
        </Item>
      </div>
    );
  }
  const { right, of, upset } = day;
  return (
    <div className={styles.panel}>
      <Item icon="record" label="Model’s Take" title={`${right} of ${of} right`}>
        {right === of ? "It called every match" : `It missed ${of - right}`}
      </Item>
      {upset && (
        <Item icon="hotTake" label="Biggest upset" row={upset.row} players={[upset.row[upset.winner]]} title={upset.row[upset.winner].short}>
          Beat {upset.row[otherSide(upset.winner)].short} with a {upset.chance}% chance
        </Item>
      )}
    </div>
  );
}

function Item({ icon, label, title, row, players = [], children }: { icon: IconName; label: string; title: string; row?: BoardRow; players?: MatchPlayer[]; children: ReactNode }) {
  const inside = (
    <>
      <span className={styles.label}>
        <Icon name={icon} size={18} />
        {label}
      </span>
      <span className={styles.body}>
        {players.length > 0 && (
          <span className={styles.faces}>
            {players.map((p) => (
              <PlayerPhoto key={p.id} player={p} size={48} />
            ))}
          </span>
        )}
        <span>
          <b>{title}</b>
          <span className={styles.detail}>{children}</span>
        </span>
      </span>
    </>
  );
  return row ? (
    <a className={styles.item} href={`#${cardId(row)}`}>
      {inside}
    </a>
  ) : (
    <div className={styles.item}>{inside}</div>
  );
}
