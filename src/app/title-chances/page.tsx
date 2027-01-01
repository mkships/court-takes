import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import pill from "@/components/Pill.module.css";
import { Icon } from "@/components/Icon";
import { PlayerRow, playerDetail } from "@/components/PlayerRow";
import { SubHeader, SubNav } from "@/components/SubHeader";
import { loadTitles, practiceTitles } from "@/lib/titles/load";
import { chanceText, type TitleDraw, type TitleRow } from "@/lib/titles/view";
import styles from "./title-chances.module.css";

export const metadata: Metadata = {
  title: "Title chances",
  description: "Each player's chance of winning the tournament, worked out from the draw, for ATP and WTA.",
};

/** The players shown before "Show all". */
const TOP = 8;

type Search = Promise<{ event?: string | string[] }>;

export default function TitleChancesPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense
      fallback={
        <>
          <SubHeader>
            <span>Loading the draws…</span>
          </SubHeader>
          <div className={`wrap ${styles.page}`}>
            <h1>Title chances</h1>
          </div>
        </>
      }
    >
      <Titles searchParams={searchParams} />
    </Suspense>
  );
}

async function Titles({ searchParams }: { searchParams: Search }) {
  await connection();
  const { event: wanted } = await searchParams;
  const real = process.env.DATABASE_URL ? await loadTitles() : [];
  const events = real.length > 0 ? real : practiceTitles;
  const event = events.find((e) => e.key === wanted) ?? events[0];
  return (
    <>
      <SubHeader>
        {event.practice && <strong>{event.name}</strong>}
        {events.length > 1 ? (
          <SubNav label={event.practice ? "Rounds" : "Tournaments"}>
            {events.map((e) => (
              <Link key={e.key} href={`/title-chances?event=${encodeURIComponent(e.key)}`} aria-current={e.key === event.key ? "page" : undefined}>
                {!e.tab && <Icon name={e.surface} />}
                {e.tab ?? e.name}
              </Link>
            ))}
          </SubNav>
        ) : (
          <>
            <strong>{event.name}</strong>
            <span>The draw today</span>
            <span>
              <Icon name={event.surface} />
              {event.surface[0].toUpperCase() + event.surface.slice(1)} <i data-extra>court</i>
            </span>
          </>
        )}
      </SubHeader>
      <div className={`wrap ${styles.page}`}>
        <h1 className={styles.title}>Title chances</h1>
        {event.practice && (
          <p className={styles.practice}>A practice draw from January, as it stood before {event.tab?.toLowerCase()}. Real tournaments appear here once their draw is out.</p>
        )}
        <div className={styles.draws}>
          {event.draws.map((draw) => (
            <Draw key={draw.tour} draw={draw} />
          ))}
        </div>
        <section className={styles.how}>
          <h2>How this works</h2>
          <p>
            We take each player’s path through the draw and work out their chance in every match they could play, from the same ratings as every other
            win chance here. ATP and WTA ratings are separate, so compare players within one tour only. The likeliest exit is the opponent and round where
            that player’s run most often ends. Injuries and news are not included.
          </p>
        </section>
      </div>
    </>
  );
}

function Draw({ draw }: { draw: TitleDraw }) {
  const [top, rest] = [draw.rows.slice(0, TOP), draw.rows.slice(TOP)];
  return (
    <section>
      <div className={styles.head}>
        <h2>{draw.tour}</h2>
        <span>{draw.round ?? "Finished"}</span>
      </div>
      {draw.unknown > 0 && (
        <p className={styles.note}>
          {draw.unknown === 1 ? "One place is" : `${draw.unknown} places are`} still open for qualifiers, so this doesn’t add up to 100% yet.
        </p>
      )}
      <ol className={styles.top}>
        {top.map((r, i) => (
          <li key={r.player.id}>
            <PlayerRow player={r.player} value={<Chance row={r} />} strong={i === 0 && !r.out} lost={r.out} />
            {!r.out && (
              <span className={styles.bar} aria-hidden="true">
                <i style={{ width: `${r.title * 100}%` }} />
              </span>
            )}
            {r.why && <p className={styles.why}>{r.why}</p>}
          </li>
        ))}
      </ol>
      {rest.length > 0 && (
        <details className={styles.more}>
          <summary className={pill.pill}>Show the other {rest.length} <Icon name="down" size={16} /></summary>
          <ol start={TOP + 1}>
            {rest.map((r) => (
              <li key={r.player.id} data-out={r.out || undefined}>
                <span>
                  {r.player.name} <small>{playerDetail(r.player)}</small>
                </span>
                <Chance row={r} />
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}

/** Now, and before the first match when that was different. */
function Chance({ row: { title, start, out } }: { row: TitleRow }) {
  const now = out ? "Out" : chanceText(title);
  const before = start === undefined ? now : chanceText(start);
  return (
    <span className={styles.chance}>
      {now}
      {before !== now && <small>{before} at the start</small>}
    </span>
  );
}
