"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { PlayerRow } from "@/components/PlayerRow";
import { Icon } from "@/components/Icon";
import { Choice, SubHeader } from "@/components/SubHeader";
import { takeOut } from "@/lib/follows/board";
import { boardFor, dayIn, shiftDay, untimed, type Board, type BoardGroup, type BoardRow } from "@/lib/matches/board";
import { isDone } from "@/lib/matches/types";
import { chanceOf, modelPick } from "@/lib/scoring";
import { titleKey } from "@/lib/titles/view";
import type { Side, Tour } from "@/lib/types";
import styles from "./matches.module.css";

const OFFICIAL: Record<Tour, string> = {
  ATP: "https://www.atptour.com/en/scores/current",
  WTA: "https://www.wtatennis.com/scores",
};

const never = () => () => {};
/** The fan's timezone. The server can't know it, so the first paint is UTC and says so. */
const useTimeZone = () => useSyncExternalStore(never, () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", () => "UTC");
const useLocale = () => useSyncExternalStore(never, () => navigator.language || "en-GB", () => "en-GB");

const clock = (at: string, timeZone: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(at));

const zoneName = (at: string, timeZone: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: "short" }).formatToParts(new Date(at)).find((p) => p.type === "timeZoneName")?.value ?? timeZone;

const longDay = (day: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${day}T12:00:00Z`));

const DAYS = [
  { value: -1, label: "Yesterday" },
  { value: 0, label: "Today" },
  { value: 1, label: "Tomorrow" },
];
const TOURS = [
  { value: "both", label: "Both" },
  { value: "ATP", label: "ATP" },
  { value: "WTA", label: "WTA" },
] as const;

/**
 * `titles` lists the events whose title chances are ready. `followed` lists the fan's players, whose matches stand first.
 * `practice` is for a test version, which has no database.
 */
export function BoardView({ board, now, titles, followed, practice }: { board: Board; now: string; titles: string[]; followed: string[]; practice?: boolean }) {
  const timeZone = useTimeZone();
  const locale = useLocale();
  const [by, setBy] = useState(0);
  const [which, setWhich] = useState<Tour | "both">("both");
  const tour = which === "both" ? undefined : which;
  const day = shiftDay(dayIn(timeZone, now), by);
  const all = boardFor(board.rows, { day, timeZone, tour });
  const { mine, groups } = takeOut(all, followed);
  const waiting = by === 1 ? untimed(board.rows, tour) : [];
  const count = all.reduce((n, g) => n + g.rows.length, 0);

  return (
    <>
      <SubHeader>
        <Choice label="Day" options={DAYS} value={by} onChange={setBy} />
        <Choice label="Tour" options={TOURS} value={which} onChange={setWhich} />
      </SubHeader>
      <div className={`wrap ${styles.page}`}>
        <div className={styles.head}>
          <h1>All matches</h1>
          {/* Each tournament with a draw has its own link. Without one, the page still needs a way there. */}
          {!groups.some((g) => titles.includes(titleKey(g.name, g.surface))) && <Link href="/title-chances">Title chances</Link>}
        </div>
        {practice && <p className={styles.practice}>Test version: the real Australian Open 2026, with made-up start times.</p>}
        <p className={styles.status} role="status">
          <strong>{longDay(day)}</strong>
          <span>{count === 1 ? "1 match" : `${count} matches`}</span>
          <span>Times in {zoneName(now, timeZone, locale)}</span>
          {board.updatedAt && <span>Updated {dayIn(timeZone, board.updatedAt) === dayIn(timeZone, now) ? "" : `${longDay(dayIn(timeZone, board.updatedAt))}, `}{clock(board.updatedAt, timeZone)}</span>}
          {all.some((g) => g.rows.some((r) => r.chanceA !== null)) && <span>Percentages are the Model’s Take</span>}
        </p>

        {mine.length > 0 && (
          <section className={styles.event}>
            <header className={styles.eventHead}>
              <h2>Your players</h2>
            </header>
            <ul className={styles.matches}>
              {mine.map((r) => (
                <Match key={r.id} row={r} timeZone={timeZone} now={now} showTour showEvent />
              ))}
            </ul>
          </section>
        )}
        {groups.map((g) => (
          <Event key={g.key} group={g} timeZone={timeZone} now={now} titles={titles} />
        ))}
        {count === 0 && <p className={styles.empty}>{empty(tour, by, waiting.length > 0)}</p>}
        {waiting.length > 0 && (
          <>
            <h2 className={styles.waiting}>Start time not set yet</h2>
            {waiting.map((g) => (
              <Event key={g.key} group={g} timeZone={timeZone} now={now} titles={titles} />
            ))}
          </>
        )}
      </div>
    </>
  );
}

function empty(tour: Tour | undefined, by: number, waiting: boolean) {
  const which = tour ? `${tour} matches` : "ATP or WTA matches";
  if (by < 0) return `No ${which} were played.`;
  if (by === 1) return waiting ? `No ${which} have a start time yet.` : `No ${which} are scheduled yet. Tomorrow's order of play often comes out in the evening.`;
  return `No ${which} today.`;
}

function Event({ group, timeZone, now, titles }: { group: BoardGroup; timeZone: string; now: string; titles: string[] }) {
  const title = titleKey(group.name, group.surface);
  return (
    <section data-surface={group.surface} className={styles.event}>
      <header className={styles.eventHead}>
        <h2>
          <Icon name={group.surface} size={20} />
          {group.name}
        </h2>
        <p>
          {group.tours.toSorted().join(" and ")}, {group.surface}
        </p>
        {titles.includes(title) && (
          <Link href={`/title-chances?event=${encodeURIComponent(title)}`} className={styles.titles}>
            Title chances
          </Link>
        )}
      </header>
      <ul className={styles.matches}>
        {group.rows.map((r) => (
          <Match key={r.id} row={r} timeZone={timeZone} now={now} showTour={group.tours.length > 1} />
        ))}
      </ul>
    </section>
  );
}

const ENDED: Partial<Record<BoardRow["status"], string>> = {
  finished: "Finished",
  retired: "Ended by retirement",
  defaulted: "Ended by default",
  walkover: "Walkover",
};

function Match({ row, timeZone, now, showTour, showEvent }: { row: BoardRow; timeZone: string; now: string; showTour: boolean; showEvent?: boolean }) {
  const done = isDone(row);
  const late = row.status === "scheduled" && row.startsAt !== null && row.startsAt <= now;
  const when = done ? ENDED[row.status] : row.status === "in_progress" ? "In progress" : row.startsAt ? clock(row.startsAt, timeZone) : "Time not set";
  return (
    <li className={styles.match}>
      <p className={styles.when}>
        <b>{when}</b>
        <span>
          {showTour && `${row.tour}, `}
          {showEvent && `${row.event.name}, `}
          {showTour ? row.round.toLowerCase() : row.round}
        </span>
      </p>
      <Player row={row} side="a" done={done} />
      <Player row={row} side="b" done={done} />
      {done ? <Verdict row={row} /> : row.why && <p className={styles.why}>{row.why}</p>}
      {row.preview && (
        <Link className={styles.official} href={`/match/${row.id}`} aria-label={`Match preview: ${row.a.short} v ${row.b.short}`}>
          Match preview
        </Link>
      )}
      {(row.status === "in_progress" || late) && (
        <a className={styles.official} href={OFFICIAL[row.tour]} target="_blank" rel="noreferrer">
          Official live scores
        </a>
      )}
    </li>
  );
}

/** After a match, the chance makes way for the score, so say what the model thought. */
function Verdict({ row }: { row: BoardRow }) {
  if (row.chanceA === null) return null;
  const match = { chanceA: row.chanceA };
  const side = modelPick(match);
  return (
    <p className={styles.why}>
      Model’s Take: {row[side].short}, {chanceOf(match, side)}%
    </p>
  );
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
      value={done ? score : chance === undefined ? undefined : `${chance}%`}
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
