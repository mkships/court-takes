import Link from "next/link";
import { Ball } from "@/components/Ball";
import { PillOut } from "@/components/Pill";
import { Flag } from "@/components/Flag";
import { Icon } from "@/components/Icon";
import { Mark } from "@/components/Mark";
import type { BoardRow, Numbers } from "@/lib/matches/board";
import { isDone } from "@/lib/matches/types";
import { modelWasRight } from "@/lib/matches/verdict";
import { chanceOf, modelPick } from "@/lib/scoring";
import type { Side, Tour } from "@/lib/types";
import { MoreTake } from "./MoreTake";
import styles from "./MatchLine.module.css";

const OFFICIAL: Record<Tour, string> = {
  ATP: "https://www.atptour.com/en/scores/current",
  WTA: "https://www.wtatennis.com/scores",
};

const STATUS: Partial<Record<BoardRow["status"], string>> = {
  in_progress: "In play",
  finished: "Finished",
  retired: "Retired",
  defaulted: "Default",
  walkover: "Walkover",
};

export const clock = (at: string, timeZone: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(at));

/** Shows a reason that AI wrote. Once a match is over the result stands there instead. */
export const byAi = (row: BoardRow) => !!row.ai && !!row.why && !isDone(row);

/** After a match its score stands where the numbers were. */
export const hasNumbers = (row: BoardRow) => !!row.numbers && !isDone(row);

interface Props {
  row: BoardRow;
  timeZone: string;
  now: string;
  /** The column above is headed "CourtTake AI", so a reason that isn't from AI says where it comes from. */
  mixed?: boolean;
  /** The block has columns for the players' numbers. */
  numbers?: boolean;
  /** Leave out what the heading above the list already says. */
  showTour?: boolean;
  showRound?: boolean;
  showEvent?: boolean;
  /** The side the fan picked. */
  pick?: Side;
}

/** One match in a list: when, who with the chance or the score, and the model's reason. The whole line opens the preview. */
export function MatchLine({ row, timeZone, now, mixed, numbers, showTour, showRound, showEvent, pick }: Props) {
  const done = isDone(row);
  const live = row.status === "in_progress" || (row.status === "scheduled" && row.startsAt !== null && row.startsAt <= now);
  return (
    <li className={styles.line} data-opens={row.preview || undefined}>
      <div className={styles.when}>
        <b>{STATUS[row.status] ?? (row.startsAt && clock(row.startsAt, timeZone))}</b>
        {showTour && <span>{row.tour}</span>}
        {showEvent && <span>{row.event.name}</span>}
        {showRound && <span>{row.round}</span>}
        {row.eight && <span>Daily Takes</span>}
      </div>
      <div className={styles.players} data-numbers={numbers || undefined}>
        <Player row={row} side="a" done={done} picked={pick === "a"} />
        <Player row={row} side="b" done={done} picked={pick === "b"} />
      </div>
      <div className={styles.take}>
        {done ? <Verdict row={row} /> : row.why && (
          <>
            <span className={styles.source}>{byAi(row) ? "CourtTake AI" : "CourtTake"}</span>
            <p>{row.why}</p>
            {row.more?.map((text) => <p key={text} className={styles.more}>{text}</p>)}
            {!!row.more?.length && <MoreTake row={row} />}
            {mixed && !byAi(row) && <span className={styles.plain}>From our ratings</span>}
          </>
        )}
        {live && (
          <PillOut href={OFFICIAL[row.tour]}>Official live scores</PillOut>
        )}
      </div>
      {row.preview && (
        <Link className={styles.open} href={`/match/${row.id}`} aria-label={`Match preview: ${row.a.short} v ${row.b.short}`}>
          <Icon name="next" size={20} />
        </Link>
      )}
    </li>
  );
}

/** After a match the score takes the place of the chances, so this says who the model had. */
function Verdict({ row }: { row: BoardRow }) {
  if (row.chanceA === null) return null;
  const match = { chanceA: row.chanceA };
  const side = modelPick(match);
  const right = modelWasRight(row);
  return (
    <p className={styles.verdict}>
      {right !== undefined && <Mark result={right ? "right" : "wrong"} size={20} />}
      CourtTake had {row[side].short} at {chanceOf(match, side)}%
    </p>
  );
}

function Player({ row, side, done, picked }: { row: BoardRow; side: Side; done: boolean; picked: boolean }) {
  const player = row[side];
  const won = row.winner === side;
  const chance = row.chanceA === null ? undefined : chanceOf({ chanceA: row.chanceA }, side);
  const strong = done ? won : chance !== undefined && chance >= 50;
  return (
    <p className={styles.player} data-strong={strong || undefined}>
      <Flag country={player.country} width={24} />
      <span className={styles.name}>
        {player.name}
        {player.country && <span className="srOnly">, {player.country}</span>}
        {player.seed && <small>{player.seed}</small>}
        {picked && (
          <span className={styles.mine}>
            <Ball size={14} />
            <span className="srOnly">, your pick</span>
          </span>
        )}
      </span>
      {won && <span className="srOnly">won</span>}
      {!done && row.numbers && <PlayerNumbers of={row.numbers[side]} />}
      {done ? <Sets row={row} side={side} /> : chance !== undefined && <span className={styles.chance}>{chance}%</span>}
    </p>
  );
}

/** In columns where there is room, and one line of words under the name on a phone. */
function PlayerNumbers({ of: { rank, h2h, form } }: { of: Numbers }) {
  return (
    <>
      <span className={styles.number} aria-hidden="true">{rank ?? "–"}</span>
      <span className={styles.number} aria-hidden="true">{h2h}</span>
      <span className={styles.number} aria-hidden="true">{form ?? "–"}</span>
      <span className={styles.words}>
        {rank !== undefined && <span>Ranking <b>{rank}</b></span>}
        <span>H2H <b>{h2h}</b></span>
        {form && <span>Last 10 <b>{form}</b></span>}
      </span>
    </>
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
