import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { loadTitles, practiceTitles } from "@/lib/titles/load";
import { chanceText, type TitleDraw, type TitleEvent, type TitleRow } from "@/lib/titles/view";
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
    <div className={`wrap ${styles.page}`}>
      <h1>Title chances</h1>
      <Suspense fallback={<p className={styles.muted}>Loading the draws…</p>}>
        <Titles searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Titles({ searchParams }: { searchParams: Search }) {
  await connection();
  const { event: wanted } = await searchParams;
  const events = process.env.DATABASE_URL ? await loadTitles() : [];
  const event = events.find((e) => e.key === wanted) ?? events[0] ?? practiceTitles;
  return (
    <>
      <p className={styles.lead}>{subtitle(event)}</p>
      {events.length > 1 && (
        <nav aria-label="Tournaments" className={styles.events}>
          {events.map((e) => (
            <Link key={e.key} href={`/title-chances?event=${encodeURIComponent(e.key)}`} aria-current={e.key === event.key ? "page" : undefined}>
              {e.name}
            </Link>
          ))}
        </nav>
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
          win chance here. ATP and WTA ratings are separate, so compare players within one tour only. Injuries and news are not included.
        </p>
      </section>
    </>
  );
}

const subtitle = (e: TitleEvent) =>
  e.practice ? `Practice draw: ${e.name}, as it stood before round 3` : e.name;

function Draw({ draw }: { draw: TitleDraw }) {
  const [top, rest] = [draw.rows.slice(0, TOP), draw.rows.slice(TOP)];
  const most = draw.rows[0]?.title || 1;
  const list = (rows: TitleRow[]) => (
    <ol className={styles.list}>
      {rows.map((r) => (
        <Player key={r.player.id} row={r} most={most} />
      ))}
    </ol>
  );
  return (
    <section>
      <div className={styles.head}>
        <h2>{draw.tour}</h2>
        <span className={styles.muted}>{draw.round ? `${draw.round} next` : "Finished"}</span>
      </div>
      {draw.unknown > 0 && (
        <p className={styles.note}>
          {draw.unknown === 1 ? "One place is" : `${draw.unknown} places are`} still open for qualifiers, so these don’t add up to 100% yet.
        </p>
      )}
      {list(top)}
      {rest.length > 0 && (
        <details className={styles.more}>
          <summary>Show all {draw.rows.length} players</summary>
          {list(rest)}
        </details>
      )}
    </section>
  );
}

function Player({ row, most }: { row: TitleRow; most: number }) {
  const { player: p, title, start, out, why } = row;
  const about = [p.seed ? `Seed ${p.seed}` : "", p.country ?? ""].filter(Boolean).join(", ");
  const before = start === undefined ? null : chanceText(start);
  return (
    <li className={out ? styles.out : undefined}>
      <span className={styles.name}>
        <b>{p.name}</b>
        {about && <small>{about}</small>}
      </span>
      <span className={styles.chance}>
        <b>{out ? "Out" : chanceText(title)}</b>
        {before && (out || before !== chanceText(title)) && <small>{before} at the start</small>}
      </span>
      {!out && (
        <span className={styles.bar} aria-hidden="true">
          <i style={{ width: `${Math.max(0.5, (title / most) * 100)}%` }} />
        </span>
      )}
      {why && <p className={styles.why}>{why}</p>}
    </li>
  );
}
