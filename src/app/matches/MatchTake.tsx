import Link from "next/link";
import { Flag } from "@/components/Flag";
import { Icon } from "@/components/Icon";
import { Mark } from "@/components/Mark";
import { PlayerRow } from "@/components/PlayerRow";
import type { BoardRow } from "@/lib/matches/board";
import { modelWasRight } from "@/lib/matches/highlights";
import { isDone } from "@/lib/matches/types";
import { chanceOf, modelPick } from "@/lib/scoring";
import type { Side, Tour } from "@/lib/types";
import styles from "./MatchTake.module.css";

const OFFICIAL: Record<Tour, string> = {
  ATP: "https://www.atptour.com/en/scores/current",
  WTA: "https://www.wtatennis.com/scores",
};

const ENDED: Partial<Record<BoardRow["status"], string>> = {
  finished: "Finished",
  retired: "Ended by retirement",
  defaulted: "Ended by default",
  walkover: "Walkover",
};

export const clock = (at: string, timeZone: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(at));

export const cardId = (row: BoardRow) => `match-${row.id}`;

interface Props {
  row: BoardRow;
  timeZone: string;
  now: string;
  showTour: boolean;
  /** For a list that mixes tournaments. */
  showEvent?: boolean;
}

/** One match on the board: when it is, who plays, then the Model's Take, which is what a fan came for. */
export function MatchTake({ row, timeZone, now, showTour, showEvent }: Props) {
  const done = isDone(row);
  const live = row.status === "in_progress" || (row.status === "scheduled" && row.startsAt !== null && row.startsAt <= now);
  const when = done ? ENDED[row.status] : row.status === "in_progress" ? "In progress" : row.startsAt && clock(row.startsAt, timeZone);
  return (
    <li id={cardId(row)} className={styles.card}>
      <div className={styles.top}>
        <b>{when}</b>
        <span>
          {showEvent && <Flag country={row.event.country} width={18} />}
          {showEvent && `${row.event.name}, `}
          {showTour ? `${row.tour}, ${row.round.toLowerCase()}` : row.round}
        </span>
        {live && (
          <a href={OFFICIAL[row.tour]} target="_blank" rel="noreferrer" aria-label={`Official ${row.tour} live scores`}>
            Live scores
          </a>
        )}
      </div>
      <div className={styles.players}>
        <Player row={row} side="a" done={done} />
        <Player row={row} side="b" done={done} />
      </div>
      <Take row={row} done={done} />
    </li>
  );
}

function Take({ row, done }: { row: BoardRow; done: boolean }) {
  const text = done ? verdict(row) : row.why;
  if (!text) return null;
  const right = done ? modelWasRight(row) : undefined;
  return (
    <div className={styles.take}>
      <p className={styles.label}>
        {right === undefined ? <Icon name="withModel" size={18} /> : <Mark result={right ? "right" : "wrong"} size={18} />}
        Model’s Take
      </p>
      <p className={styles.reason}>{text}</p>
      {row.preview && (
        <Link href={`/match/${row.id}`} aria-label={`Match preview: ${row.a.short} v ${row.b.short}`}>
          {done ? "Match preview" : "The case for each player"}
          <Icon name="next" size={18} />
        </Link>
      )}
    </div>
  );
}

/** After a match the chances make way for the score, so say what the model thought. */
function verdict(row: BoardRow) {
  if (row.chanceA === null) return null;
  const match = { chanceA: row.chanceA };
  if (row.chanceA === 50) return "The model had this one at 50% each.";
  const pick = modelPick(match);
  if (modelWasRight(row) === false) return `The model gave ${row[row.winner!].short} only ${chanceOf(match, row.winner!)}%.`;
  return `The model had ${row[pick].short} at ${chanceOf(match, pick)}%.`;
}

function Player({ row, side, done }: { row: BoardRow; side: Side; done: boolean }) {
  const won = row.winner === side;
  const chance = row.chanceA === null ? undefined : chanceOf({ chanceA: row.chanceA }, side);
  const score = (
    <>
      {won && <span className="srOnly">won</span>}
      <Sets row={row} side={side} />
    </>
  );
  return (
    <PlayerRow
      player={row[side]}
      value={done ? score : chance === undefined ? undefined : <span className={styles.chance}>{chance}%</span>}
      strong={!done && chance !== undefined && chance >= 50}
      lost={row.winner !== null && !won}
    />
  );
}

function Sets({ row, side }: { row: BoardRow; side: Side }) {
  return (
    <span className={styles.sets}>
      {row.sets.map((s, i) => {
        const mine = side === "a" ? s.a : s.b;
        const theirs = side === "a" ? s.b : s.a;
        return (
          <span key={i} data-won={(mine > theirs && mine >= 6) || undefined}>
            {mine}
            {s.tiebreak !== undefined && mine < theirs && <sup>{s.tiebreak}</sup>}
          </span>
        );
      })}
    </span>
  );
}
