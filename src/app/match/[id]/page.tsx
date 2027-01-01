import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PillBack, PillLink } from "@/components/Pill";
import { ChanceBar } from "@/components/ChanceBar";
import { Compare, type CompareRow } from "@/components/Compare";
import { FanReasons } from "@/components/FanReasons";
import { LocalTime } from "@/components/LocalTime";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import { SavedTakes } from "@/components/SavedTakes";
import type { Sentence } from "@/lib/preview/check";
import { chanceHere, favourite, isFresh, onSurface, type MatchStats, type PreviewPlayer } from "@/lib/preview/facts";
import { named } from "@/lib/preview/line";
import { loadPreview } from "@/lib/preview/load";
import type { Side, Surface } from "@/lib/types";
import { SubHeader } from "@/components/SubHeader";
import { Icon } from "@/components/Icon";
import styles from "./page.module.css";
import { YourTake } from "./YourTake";

// Every match is looked up when it is asked for, so there is nothing to show ahead of time.
export const instant = false;

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const SIDES: Side[] = ["a", "b"];
const SURFACE: Record<Surface, string> = { hard: "Hard", clay: "Clay", grass: "Grass" };

/** The same two players as they are now, ready to move to another court. */
const whatIf = (m: MatchStats) => `/what-if?${new URLSearchParams({ a: `${m.a.id}-now`, b: `${m.b.id}-now`, surface: m.surface, sets: String(m.bestOf) })}`;

export async function generateMetadata({ params }: PageProps<"/match/[id]">): Promise<Metadata> {
  const p = await loadPreview((await params).id);
  if (!p) return {};
  const { a, b } = p.stats;
  return { title: `${a.short} v ${b.short}`, description: `${p.stats.event}. ${p.match.why}`, robots: p.sample ? { index: false } : undefined };
}

export default async function MatchPage({ params }: PageProps<"/match/[id]">) {
  const p = await loadPreview((await params).id);
  if (!p) notFound();
  const { stats: m, take } = p;
  const fav = favourite(m);
  // The players' own pages include every result, so on a practice day they would give away who won.
  const current = !p.sample && !p.practiceDay;

  return (
    <>
      <SubHeader>
        <strong data-long>{m.event}</strong>
        <span>{m.round}</span>
        <span><Icon name={m.surface} /> {SURFACE[m.surface]} <i data-extra>court</i></span>
        {/* The card has the time of a real match, or how it stands. */}
        {!p.match.real && <span data-extra>{p.practiceDay ? "Practice day" : m.startsAt ? <LocalTime iso={m.startsAt} /> : "Time to be set"}</span>}
      </SubHeader>
      <div className={`wrap ${styles.page}`}>
        <header className={styles.head}>
          <PillBack href="/matches">All matches</PillBack>
          <h1>{m.a.short} v {m.b.short}</h1>
        </header>

        <div className={styles.columns}>
          <div>
            <YourTake match={p.match} surface={m.surface} practiceDay={p.practiceDay} calledOff={p.calledOff} />
            {p.match.real && <Suspense><SavedTakes matchIds={[p.match.id]} /></Suspense>}
          </div>

          {/* Right after the card, so a phone has the comparison beside the pick too. */}
          <aside className={styles.side} aria-label="Side by side">
            <SideBySide m={m} />
            {p.fansA !== undefined && <FanTakes m={m} fansA={p.fansA} />}
            {!p.sample && !p.practiceDay && process.env.DATABASE_URL && (
              <Suspense>
                <FanReasons match={{ id: m.matchId, a: m.a, b: m.b }} />
              </Suspense>
            )}
          </aside>

          <div className={styles.main}>
            <section aria-labelledby="take">
              <h2 id="take">{p.source === "ai" ? "CourtTake AI" : "CourtTake"}</h2>
              <div className={styles.cases}>
                {SIDES.map((s) => (
                  <Case key={s} player={m[s]} linked={current} hotTake={chanceHere(m, s) < 50} sentences={s === fav ? take.favourite : take.underdog} />
                ))}
              </div>
              <p className={styles.note}>
                {p.source === "ai" ? "Written by AI from the stats on this page, then checked against them." : "Built directly from the stats on this page."}
              </p>
            </section>

            <section aria-labelledby="surfaces">
              <h2 id="surfaces">Chance by surface</h2>
              <SurfaceTable m={m} />
              {!p.sample && <PillLink onward className={styles.more} href={whatIf(m)}>Play it on another court in What If</PillLink>}
            </section>

            <section aria-labelledby="h2h">
              <h2 id="h2h">Head-to-head</h2>
              <HeadToHead m={m} />
              {current && <PillLink onward className={styles.more} href={`/h2h/${m.a.id}/${m.b.id}`} prefetch={false}>Every meeting, side by side</PillLink>}
            </section>
          </div>
        </div>
        {p.practiceDay && <p className={styles.sample}>This match was played in {MONTH.format(new Date(m.day!))}. The preview uses only what was known before it.</p>}
        {p.sample && <p className={styles.sample}>Sample match. The win chances, form, serve and return numbers are made up.</p>}
      </div>
    </>
  );
}

const Square = ({ surface }: { surface: Surface }) => <i className={styles.square} data-surface={surface} aria-hidden="true" />;

function Case({ player, linked, hotTake, sentences }: { player: PreviewPlayer; linked: boolean; hotTake: boolean; sentences: Sentence[] }) {
  return (
    <div className={styles.case}>
      <h3><PlayerPhoto player={player} size={40} /> <span>The case for {linked ? <Link href={`/player/${player.id}`} prefetch={false}>{player.short}</Link> : player.short}</span></h3>
      {sentences.length === 0 && <p>Nothing in the stats favours {player.short} here.{hotTake && " That is what makes it a Hot Take."}</p>}
      {sentences.map((s) => (
        <p key={s.text}>{withNumbers(named(s.text))}</p>
      ))}
      {linked && <PillLink className={styles.more} href={`/player/${player.id}`} prefetch={false}>More on {player.short}</PillLink>}
    </div>
  );
}

/** Sets percentages, scores and counts in bold, and leaves years alone. */
function withNumbers(text: string) {
  return text.split(/(\d+%|\d+–\d+(?: \d+–\d+)*|\b\d{1,2}\b)/).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));
}

function SurfaceTable({ m }: { m: MatchStats }) {
  const order: Surface[] = [m.surface, ...(["hard", "clay", "grass"] as const).filter((s) => s !== m.surface)];
  return (
    <table className={styles.surfaces}>
      <thead>
        <tr><th scope="col"><span className="srOnly">Court</span></th><th scope="col">{m.a.short}</th><td /><th scope="col">{m.b.short}</th></tr>
      </thead>
      <tbody>
        {order.map((s) => {
          const a = m.chance[s];
          return (
            <tr key={s}>
              <th scope="row"><Square surface={s} /> {SURFACE[s]}{s === m.surface && <span className={styles.today}> this match</span>}</th>
              <td data-favourite={a >= 50 || undefined}>{a}%</td>
              <td><ChanceBar a={a} /></td>
              <td data-favourite={a <= 50 || undefined}>{100 - a}%</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function HeadToHead({ m }: { m: MatchStats }) {
  if (m.meetings.length === 0) return <p className={styles.empty}>They have never met. This is the first one.</p>;
  const wonA = m.meetings.filter((x) => x.winner === "a").length;
  return (
    <>
      <p className={styles.tally}>
        <span>{m.a.short}</span>
        <b className="figures">{wonA}–{m.meetings.length - wonA}</b>
        <span>{m.b.short}</span>
      </p>
      <table className={styles.table}>
        <thead>
          <tr><th scope="col">Year</th><th scope="col">Event</th><th scope="col" className={styles.court3}>Court</th><th scope="col">Winner</th><th scope="col">Score</th></tr>
        </thead>
        <tbody>
          {m.meetings.map((x) => (
            <tr key={`${x.year} ${x.event} ${x.score}`}>
              <td>{x.year}</td>
              <td>{x.event}</td>
              <td className={styles.court3}>{x.surface ? <><Square surface={x.surface} /> {SURFACE[x.surface]}</> : "–"}</td>
              <th scope="row">{m[x.winner].short}</th>
              <td>{x.score}{x.retired && <abbr title="Opponent retired"> ret.</abbr>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function SideBySide({ m }: { m: MatchStats }) {
  const wins = (r?: boolean[]) => r?.filter(Boolean).length;
  const all: { label: string; a?: number; b?: number; unit?: string }[] = [
    { label: `Wins in last ${Math.max(m.a.recent?.length ?? 0, m.b.recent?.length ?? 0)}`, a: wins(m.a.recent), b: wins(m.b.recent) },
    { label: "Serve points won", a: m.a.serve?.pct, b: m.b.serve?.pct, unit: "%" },
    { label: "Return points won", a: m.a.return?.pct, b: m.b.return?.pct, unit: "%" },
  ];
  const show = (n?: number, unit = "") => (n === undefined ? "–" : `${n}${unit}`);
  const rows = all.filter((r) => r.a !== undefined || r.b !== undefined).map((r): CompareRow => ({ label: r.label, a: show(r.a, r.unit), b: show(r.b, r.unit) }));
  const few = SIDES.filter((s) => { const n = m[s].serve?.matches; return n !== undefined && n < 10; });
  return (
    <section>
      <h2>Side by side</h2>
      <p className={styles.names} aria-hidden="true"><span>{m.a.short}</span><span>{m.b.short}</span></p>
      <Compare a={m.a.short} b={m.b.short} rows={rows} />
      <p className={styles.note}>Serve and return are on {onSurface(m.surface)} over the last 52 weeks.{few.map((s) => ` ${m[s].short} has only ${m[s].serve!.matches} matches there, so CourtTake’s reasons leave those numbers out.`)}</p>

      <h2 className={styles.formTitle}>{isFresh(m) ? "Recent form" : "Last results we have"}</h2>
      {SIDES.map((s) => m[s].recent && (
        <div key={s} className={styles.form}>
          <span>{m[s].short}</span>
          <ol aria-label={`${m[s].short}, latest match first`}>
            {m[s].recent.map((won, i) => (
              <li key={i} data-won={won}>
                <span className="srOnly">{won ? "Won" : "Lost"}</span>
                <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d={won ? "M3 8.5 6.5 12 13 4.5" : "m4 4 8 8M12 4l-8 8"} />
                </svg>
              </li>
            ))}
          </ol>
        </div>
      ))}
      <p className={styles.note}>Latest match first. Stats up to {DAY.format(new Date(m.statsTo))}.</p>
    </section>
  );
}

function FanTakes({ m, fansA }: { m: MatchStats; fansA: number }) {
  const s: Side = fansA >= 50 ? "a" : "b";
  const share = Math.max(fansA, 100 - fansA), fav = favourite(m);
  return (
    <section className={styles.fans}>
      <h2>Fan Takes</h2>
      <p>
        <b className={styles.share}>{share}%</b>
        of fans say {m[s].short}. {s === fav ? `CourtTake agrees, at ${chanceHere(m, s)}%.` : `CourtTake gives ${m[fav].short} ${chanceHere(m, fav)}%.`}
      </p>
    </section>
  );
}
