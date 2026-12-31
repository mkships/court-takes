"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Flag } from "@/components/Flag";
import { Icon } from "@/components/Icon";
import { Choice, SubHeader } from "@/components/SubHeader";
import { takeOut } from "@/lib/follows/board";
import { boardFor, dayIn, shiftDay, untimed, type Board, type BoardGroup, type BoardRow } from "@/lib/matches/board";
import { titleKey } from "@/lib/titles/view";
import type { Surface, Tour } from "@/lib/types";
import { DayHighlights } from "./DayHighlights";
import { clock, MatchTake } from "./MatchTake";
import styles from "./matches.module.css";

const never = () => () => {};
/** The fan's timezone. The server can't know it, so the first paint is UTC and says so. */
const useTimeZone = () => useSyncExternalStore(never, () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", () => "UTC");
const useLocale = () => useSyncExternalStore(never, () => navigator.language || "en-GB", () => "en-GB");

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
  // Only while the whole day is still ahead.
  const starts = all.flatMap((g) => g.rows.map((r) => r.startsAt!)).sort();
  const first = starts[0] > now ? starts[0] : undefined;

  return (
    <>
      <SubHeader>
        <Choice label="Day" options={DAYS} value={by} onChange={setBy} />
        <Choice label="Tour" options={TOURS} value={which} onChange={setWhich} />
      </SubHeader>
      <div className={`wrap ${styles.page}`}>
        {practice && <p className={styles.practice}>Test version: the real Australian Open 2026, with made-up start times.</p>}
        <div className={styles.head}>
          <div className={styles.day} role="status">
            <h1>{longDay(day)}</h1>
            {count > 0 && (
              <p>
                {count === 1 ? "1 match" : `${count} matches`}
                {first && `, ${count === 1 ? "" : "the first "}at ${clock(first, timeZone)}`}
              </p>
            )}
          </div>
          <DayHighlights rows={all.flatMap((g) => g.rows)} />
        </div>

        {mine.length > 0 && (
          <section className={styles.event}>
            <header className={styles.eventHead}>
              <h2>Your players</h2>
            </header>
            <ul className={styles.matches}>
              {mine.map((r) => (
                <MatchTake key={r.id} row={r} timeZone={timeZone} now={now} showTour showEvent />
              ))}
            </ul>
          </section>
        )}
        {groups.map((g) => (
          <section key={g.key} className={styles.event}>
            <EventHead group={g} titles={titles} />
            <ul className={styles.matches}>
              {g.rows.map((r) => (
                <MatchTake key={r.id} row={r} timeZone={timeZone} now={now} showTour={g.tours.length > 1} />
              ))}
            </ul>
          </section>
        ))}
        {count === 0 && <p className={styles.empty}>{empty(tour, by, waiting.length > 0)}</p>}
        {waiting.length > 0 && (
          <>
            <h2 className={styles.waiting}>Start time not set yet</h2>
            {waiting.map((g) => (
              <section key={g.key} className={styles.event}>
                <EventHead group={g} titles={titles} small />
                <ul className={styles.pairs}>
                  {g.rows.map((r) => (
                    <Pair key={r.id} row={r} />
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}

        <p className={styles.fine}>
          <span>Times are in {zoneName(now, timeZone, locale)}.</span>
          {board.updatedAt && (
            <span>
              Scores and times updated {dayIn(timeZone, board.updatedAt) === dayIn(timeZone, now) ? "today" : `on ${longDay(dayIn(timeZone, board.updatedAt))}`} at {clock(board.updatedAt, timeZone)}.
            </span>
          )}
          {/* Each tournament with a draw has its own link. Without one, the page still needs a way there. */}
          {!groups.some((g) => titles.includes(titleKey(g.name, g.surface))) && <Link href="/title-chances">Title chances</Link>}
        </p>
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

const COURT: Record<Surface, string> = { hard: "Hard court", clay: "Clay court", grass: "Grass court" };

function EventHead({ group, titles, small }: { group: BoardGroup; titles: string[]; small?: boolean }) {
  const title = titleKey(group.name, group.surface);
  const Name = small ? "h3" : "h2";
  return (
    <header className={styles.eventHead} data-small={small || undefined}>
      {group.country && <Flag country={group.country} width={small ? 28 : 44} />}
      <div>
        <Name>{group.name}</Name>
        <p>
          {group.tours.toSorted().join(" and ")}
          <span>
            <Icon name={group.surface} size={18} />
            {COURT[group.surface]}
          </span>
        </p>
      </div>
      {!small && titles.includes(title) && <Link href={`/title-chances?event=${encodeURIComponent(title)}`}>Title chances</Link>}
    </header>
  );
}

/** A match without a time has no prediction yet, so one line says it all. */
function Pair({ row }: { row: BoardRow }) {
  return (
    <li>
      <span className={styles.pairTour}>{row.tour}</span>
      <Flag country={row.a.country} />
      <b>{row.a.short}</b>
      <span>v</span>
      <Flag country={row.b.country} />
      <b>{row.b.short}</b>
    </li>
  );
}
