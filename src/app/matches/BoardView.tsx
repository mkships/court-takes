"use client";

import { useState, useSyncExternalStore } from "react";
import { PillLink } from "@/components/Pill";
import { Flag } from "@/components/Flag";
import { Icon } from "@/components/Icon";
import { Choice, SubHeader } from "@/components/SubHeader";
import { takeOut } from "@/lib/follows/board";
import { boardFor, dayIn, shiftDay, untimed, type Board, type BoardGroup, type BoardRow } from "@/lib/matches/board";
import { useTakes } from "@/lib/takes";
import { titleKey } from "@/lib/titles/view";
import type { Side, Surface, Tour } from "@/lib/types";
import { byAi, clock, hasNumbers, MatchLine } from "./MatchLine";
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
  const { picks } = useTakes();
  const [by, setBy] = useState(0);
  const [which, setWhich] = useState<Tour | "both">("both");
  const tour = which === "both" ? undefined : which;
  const day = shiftDay(dayIn(timeZone, now), by);
  const { mine, groups } = takeOut(boardFor(board.rows, { day, timeZone, tour }), followed);
  // Matches without a time stand under their own tournament.
  const waiting = by === 1 ? untimed(board.rows, tour) : [];
  const events = [...groups, ...waiting.filter((w) => !groups.some((g) => g.key === w.key)).map((w) => ({ ...w, rows: [] }))];
  const shown = [...mine, ...groups.flatMap((g) => g.rows)];
  const updated = board.updatedAt && dayIn(timeZone, board.updatedAt);

  return (
    <>
      <SubHeader>
        <Choice label="Day" options={DAYS} value={by} onChange={setBy} />
        <Choice label="Tour" options={TOURS} value={which} onChange={setWhich} />
      </SubHeader>
      <div className={`wrap ${styles.page}`}>
        <h1>{longDay(day)}</h1>
        {practice && <p className={styles.practice}>Test version: the real Australian Open 2026, with made-up start times.</p>}

        {mine.length > 0 && (
          <section className={styles.event}>
            <header className={styles.head}>
              <div className={styles.title}>
                <h2>Your players</h2>
              </div>
              <Labels rows={mine} />
            </header>
            <ul>
              {mine.map((r) => (
                <MatchLine key={r.id} row={r} pick={picks[r.id]} timeZone={timeZone} now={now} mixed={mine.some(byAi)} numbers={mine.some(hasNumbers)} showTour showEvent showRound />
              ))}
            </ul>
          </section>
        )}
        {events.map((g) => (
          <Event key={g.key} group={g} picks={picks} waiting={waiting.find((w) => w.key === g.key)?.rows ?? []} timeZone={timeZone} now={now} titles={titles} />
        ))}
        {mine.length + events.length === 0 && <p className={styles.empty}>{empty(tour, by)}</p>}

        <p className={styles.fine}>
          <span>Times in {zoneName(now, timeZone, locale)}</span>
          {board.updatedAt && updated && (
            <span>
              Updated {updated === dayIn(timeZone, now) ? "" : `${longDay(updated)}, `}
              {clock(board.updatedAt, timeZone)}
            </span>
          )}
          {shown.some((r) => r.eight) && <PillLink small onward href="/">Pick the Daily Takes</PillLink>}
          {/* Each tournament with a draw has its own link. Without one, the page still needs a way there. */}
          {!events.some((g) => titles.includes(titleKey(g.name, g.surface))) && <PillLink small href="/title-chances">Title chances</PillLink>}
        </p>
      </div>
    </>
  );
}

function empty(tour: Tour | undefined, by: number) {
  const which = tour ? `${tour} matches` : "ATP or WTA matches";
  if (by < 0) return `No ${which} were played.`;
  if (by === 1) return `No ${which} are scheduled yet.`;
  return `No ${which} today.`;
}

const COURT: Record<Surface, string> = { hard: "Hard", clay: "Clay", grass: "Grass" };

/** One tournament: its name once, then a line for each match. */
function Event({ group, picks, waiting, timeZone, now, titles }: { group: BoardGroup; picks: Record<string, Side>; waiting: BoardRow[]; timeZone: string; now: string; titles: string[] }) {
  const title = titleKey(group.name, group.surface);
  // A round or tour that all matches share is said once, in the heading.
  const rounds = new Set([...group.rows, ...waiting].map((r) => r.round));
  const tours = new Set([...group.rows, ...waiting].map((r) => r.tour));
  return (
    <section className={styles.event}>
      <header className={styles.head}>
        <div className={styles.title}>
          {group.country && <Flag country={group.country} width={36} />}
          <div>
            <h2>{group.name}</h2>
            <p>
              <span>{[...tours].sort().join(" and ")}</span>
              <span>
                <Icon name={group.surface} size={18} />
                {COURT[group.surface]}
              </span>
              {rounds.size === 1 && <span>{[...rounds][0]}</span>}
              {titles.includes(title) && <PillLink small href={`/title-chances?event=${encodeURIComponent(title)}`}>Title chances</PillLink>}
            </p>
          </div>
        </div>
        <Labels rows={group.rows} />
      </header>
      <ul>
        {group.rows.map((r) => (
          <MatchLine key={r.id} row={r} pick={picks[r.id]} timeZone={timeZone} now={now} mixed={group.rows.some(byAi)} numbers={group.rows.some(hasNumbers)} showTour={tours.size > 1} showRound={rounds.size > 1} />
        ))}
      </ul>
      {waiting.length > 0 && (
        <>
          <h3 className={styles.unset}>Time not set</h3>
          <ul className={styles.pairs}>
            {waiting.map((r) => (
              <Pair key={r.id} row={r} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** Heads the columns: a player's numbers and the reasons. Every line says its numbers in words for a screen reader. Where AI wrote one it says so, and `MatchLine` marks the ones it didn't write. */
function Labels({ rows }: { rows: BoardRow[] }) {
  if (rows.every((r) => r.chanceA === null)) return null;
  return (
    <>
      {rows.some(hasNumbers) && (
        <p className={styles.numbers} aria-hidden="true">
          <span>Ranking</span>
          <span>H2H</span>
          <span>Last 10</span>
          <span>Chance</span>
        </p>
      )}
      <span className={styles.label}>{rows.some(byAi) ? "CourtTake AI" : "CourtTake"}</span>
    </>
  );
}

function Pair({ row }: { row: BoardRow }) {
  return (
    <li>
      <span className={styles.tour}>{row.tour}</span>
      <Flag country={row.a.country} />
      <b>{row.a.short}</b>
      <span>v</span>
      <Flag country={row.b.country} />
      <b>{row.b.short}</b>
    </li>
  );
}
