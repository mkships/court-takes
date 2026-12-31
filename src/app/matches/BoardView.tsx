"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { boardFor, dayIn, shiftDay, untimed, type Board, type BoardGroup, type BoardRow } from "@/lib/matches/board";
import { isDone } from "@/lib/matches/types";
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
  { by: -1, label: "Yesterday" },
  { by: 0, label: "Today" },
  { by: 1, label: "Tomorrow" },
];
const TOURS = [undefined, "ATP", "WTA"] as const;

/** `titles` lists the events whose title chances are ready. */
export function BoardView({ board, now, titles }: { board: Board; now: string; titles: string[] }) {
  const timeZone = useTimeZone();
  const locale = useLocale();
  const [by, setBy] = useState(0);
  const [tour, setTour] = useState<Tour>();
  const day = shiftDay(dayIn(timeZone, now), by);
  const groups = boardFor(board.rows, { day, timeZone, tour });
  const waiting = by === 1 ? untimed(board.rows, tour) : [];
  const count = groups.reduce((n, g) => n + g.rows.length, 0);

  return (
    <>
      <div className={styles.controls}>
        <div role="group" aria-label="Day" className={styles.switch}>
          {DAYS.map((d) => (
            <button key={d.by} type="button" aria-pressed={by === d.by} onClick={() => setBy(d.by)}>
              {d.label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Tour" className={styles.switch}>
          {TOURS.map((t) => (
            <button key={t ?? "both"} type="button" aria-pressed={tour === t} onClick={() => setTour(t)}>
              {t ?? "Both tours"}
            </button>
          ))}
        </div>
      </div>
      <p className={styles.status} role="status">
        <strong>{longDay(day)}</strong>
        <span>{count === 1 ? "1 match" : `${count} matches`}</span>
        <span>Times in {zoneName(now, timeZone, locale)}</span>
        {board.updatedAt && <span>Updated {dayIn(timeZone, board.updatedAt) === dayIn(timeZone, now) ? "" : `${longDay(dayIn(timeZone, board.updatedAt))}, `}{clock(board.updatedAt, timeZone)}</span>}
      </p>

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
  const predicted = group.rows.some((r) => r.chanceA !== null);
  return (
    <section data-surface={group.surface} className={styles.event}>
      <header className={styles.eventHead}>
        <h2>{group.name}</h2>
        <span>
          {group.tours.toSorted().join(" and ")}, {group.surface}
        </span>
        {titles.includes(title) && (
          <Link href={`/title-chances?event=${encodeURIComponent(title)}`} className={styles.titles}>
            Title chances
          </Link>
        )}
        {predicted && <span className={styles.takeLabel}>Model’s Take</span>}
      </header>
      <ul>
        {group.rows.map((r) => (
          <Row key={r.id} row={r} timeZone={timeZone} now={now} showTour={group.tours.length > 1} />
        ))}
      </ul>
    </section>
  );
}

const ENDED: Partial<Record<BoardRow["status"], string>> = {
  finished: "Finished",
  retired: "Retired",
  defaulted: "Default",
  walkover: "Walkover",
};

function Row({ row, timeZone, now, showTour }: { row: BoardRow; timeZone: string; now: string; showTour: boolean }) {
  const done = isDone(row);
  const late = row.status === "scheduled" && row.startsAt !== null && row.startsAt <= now;
  return (
    <li className={styles.row} data-done={done ? "" : undefined}>
      <div className={styles.when}>
        <strong>{done ? ENDED[row.status] : row.status === "in_progress" ? "In progress" : row.startsAt ? clock(row.startsAt, timeZone) : "Not set"}</strong>
        <span>
          {showTour && `${row.tour} `}
          {row.round}
        </span>
      </div>
      <div className={styles.players}>
        <PlayerLine row={row} side="a" />
        <PlayerLine row={row} side="b" />
      </div>
      <p className={styles.why}>
        {row.why}
        {(row.status === "in_progress" || late) && (
          <a href={OFFICIAL[row.tour]} target="_blank" rel="noreferrer">
            Official live scores
          </a>
        )}
      </p>
    </li>
  );
}

function PlayerLine({ row, side }: { row: BoardRow; side: Side }) {
  const p = row[side];
  const chance = row.chanceA === null ? null : side === "a" ? row.chanceA : 100 - row.chanceA;
  const won = row.winner === side;
  return (
    <div className={styles.player} data-lost={row.winner !== null && !won ? "" : undefined}>
      <span className={`figures ${styles.name}`} title={p.name}>
        {p.short}
      </span>
      <span className={styles.meta}>{[p.seed && `(${p.seed})`, p.country].filter(Boolean).join(" ")}</span>
      {won && <span className="srOnly">won</span>}
      <span className={`figures ${styles.sets}`}>
        {row.sets.map((s, i) => {
          const mine = side === "a" ? s.a : s.b;
          const theirs = side === "a" ? s.b : s.a;
          return (
            <span key={i} data-won={mine > theirs && mine >= 6 ? "" : undefined}>
              {mine}
              {s.tiebreak !== undefined && mine < theirs && <sup>{s.tiebreak}</sup>}
            </span>
          );
        })}
      </span>
      {chance !== null && (
        <span className={`figures ${styles.chance}`} data-favourite={chance > 50 ? "" : undefined}>
          <span aria-hidden="true" className={styles.bar} style={{ width: `${chance}%` }} />
          <span>{chance}%</span>
        </span>
      )}
    </div>
  );
}
