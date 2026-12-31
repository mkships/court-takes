import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FanReasons } from "@/components/FanReasons";
import { LocalTime } from "@/components/LocalTime";
import type { Sentence } from "@/lib/preview/check";
import { chanceHere, favourite, isFresh, onSurface, type MatchStats } from "@/lib/preview/facts";
import { loadPreview } from "@/lib/preview/load";
import { pointsFor } from "@/lib/scoring";
import type { Side, Surface } from "@/lib/types";
import styles from "./page.module.css";

// Every match is looked up when it is asked for, so there is nothing to show ahead of time.
export const instant = false;

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const SIDES: Side[] = ["a", "b"];
const SURFACE: Record<Surface, string> = { hard: "Hard", clay: "Clay", grass: "Grass" };

export async function generateMetadata({ params }: PageProps<"/match/[id]">): Promise<Metadata> {
  const p = await loadPreview((await params).id);
  if (!p) return {};
  const { a, b } = p.stats;
  return { title: `${a.short} v ${b.short}`, description: `${p.stats.event}. ${p.take.line.text}`, robots: p.sample ? { index: false } : undefined };
}

export default async function MatchPage({ params }: PageProps<"/match/[id]">) {
  const p = await loadPreview((await params).id);
  if (!p) notFound();
  const { stats: m, take } = p;
  const fav = favourite(m);

  return (
    <div className={`wrap ${styles.page}`} data-surface={m.surface}>
      <header className={styles.head}>
        <h1>{m.a.short} v {m.b.short}</h1>
        <p className={styles.meta}>
          <strong>{m.event}</strong>
          <span>{m.tour}, {m.round.toLowerCase()}</span>
          <span>{SURFACE[m.surface]} court, best of {m.bestOf}</span>
          {m.startsAt ? <LocalTime iso={m.startsAt} /> : <span>Time to be set</span>}
        </p>
      </header>

      <div className={styles.columns}>
        <div className={styles.main}>
          <Court m={m} line={take.line.text} />

          <section aria-labelledby="take">
            <h2 id="take">Model’s Take</h2>
            <div className={styles.cases}>
              {SIDES.map((s) => (
                <Case key={s} name={m[s].short} sentences={s === fav ? take.favourite : take.underdog} />
              ))}
            </div>
            <p className={styles.note}>
              {p.source === "ai" ? "Written by AI from the stats on this page, then checked against them." : "Built directly from the stats on this page."}
            </p>
          </section>

          <section aria-labelledby="surfaces">
            <h2 id="surfaces">Chance by surface</h2>
            <SurfaceTable m={m} />
          </section>

          <section aria-labelledby="h2h">
            <h2 id="h2h">Head-to-head</h2>
            <HeadToHead m={m} />
          </section>
        </div>

        <aside className={styles.side} aria-label="Side by side">
          <SideBySide m={m} />
          {p.fansA !== undefined && <FanTakes m={m} fansA={p.fansA} />}
          {!p.sample && process.env.DATABASE_URL && (
            <Suspense>
              <FanReasons match={{ id: m.matchId, a: m.a, b: m.b }} />
            </Suspense>
          )}
        </aside>
      </div>
      {p.sample && <p className={styles.sample}>Sample match. The win chances, form, serve and return numbers are made up.</p>}
    </div>
  );
}

/** Stands in for the shared court until picks work on this page. */
function Court({ m, line }: { m: MatchStats; line: string }) {
  return (
    <section className={styles.courtBlock} aria-label="Win chance">
      <div className={styles.court}>
        {SIDES.map((s) => {
          const p = m[s], chance = chanceHere(m, s);
          return (
            <div key={s} className={styles.half} data-side={s}>
              <div className={styles.box}>
                <span className={`figures ${styles.big}`} data-long={p.short.length > 9 || undefined}>{p.short}</span>
                <span className={styles.small}>{[p.seed && `(${p.seed})`, p.country].filter(Boolean).join(" ")}</span>
              </div>
              <div className={styles.box}>
                <span className={`figures ${styles.big}`}>{chance}%</span>
                <span className={styles.small}>{pointsFor(chance)} points if right</span>
              </div>
            </div>
          );
        })}
      </div>
      <p className={styles.line}>{line}</p>
    </section>
  );
}

function Case({ name, sentences }: { name: string; sentences: Sentence[] }) {
  return (
    <div className={styles.case}>
      <h3>The case for {name}</h3>
      {sentences.length === 0 && <p>Nothing in the stats favours {name} here. That is what makes it a Hot Take.</p>}
      {sentences.map((s) => (
        <p key={s.text}>{withNumbers(s.text)}</p>
      ))}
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
    <ul className={styles.surfaces}>
      {order.map((s) => {
        const a = m.chance[s];
        return (
          <li key={s} data-surface={s}>
            <span className={styles.surfaceName}><b>{SURFACE[s]}</b>{s === m.surface && " today"}</span>
            <span className={styles.bar}>
              <span className={styles.barA} style={{ flexGrow: a }}><span className={styles.who}>{m.a.short} </span><b className="figures">{a}%</b></span>
              <span className={styles.barB} style={{ flexGrow: 100 - a }}><span className={styles.who}>{m.b.short} </span><b className="figures">{100 - a}%</b></span>
            </span>
          </li>
        );
      })}
    </ul>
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
              <td className={styles.court3}><span data-surface={x.surface}><i className={styles.dot} aria-hidden="true" /></span>{SURFACE[x.surface]}</td>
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
  const wins = (r?: boolean[]) => (r ? r.filter(Boolean).length : undefined);
  const rows: { label: string; a?: number; b?: number; unit?: string; low?: boolean; matches?: [number?, number?] }[] = [
    { label: "World ranking", a: m.a.rank, b: m.b.rank, low: true },
    { label: `Wins in last ${Math.max(m.a.recent?.length ?? 0, m.b.recent?.length ?? 0)}`, a: wins(m.a.recent), b: wins(m.b.recent) },
    { label: "Serve points won", a: m.a.serve?.pct, b: m.b.serve?.pct, unit: "%", matches: [m.a.serve?.matches, m.b.serve?.matches] },
    { label: "Return points won", a: m.a.return?.pct, b: m.b.return?.pct, unit: "%", matches: [m.a.return?.matches, m.b.return?.matches] },
  ];
  const few = SIDES.filter((s) => { const n = m[s].serve?.matches; return n !== undefined && n < 10; });
  return (
    <section>
      <h2>Side by side</h2>
      <table className={styles.compare}>
        <thead><tr><th scope="col">{m.a.short}</th><td /><th scope="col">{m.b.short}</th></tr></thead>
        <tbody>
          {rows.filter((r) => r.a !== undefined || r.b !== undefined).map((r) => {
            const better: Side | null = r.a === undefined || r.b === undefined || r.a === r.b ? null : (r.a > r.b) !== !!r.low ? "a" : "b";
            const cell = (v: number | undefined, s: Side) => (
              <td className={`figures ${styles.value}`} data-better={better === s || undefined}>{v === undefined ? "–" : `${v}${r.unit ?? ""}`}</td>
            );
            return <tr key={r.label}>{cell(r.a, "a")}<th scope="row">{r.label}</th>{cell(r.b, "b")}</tr>;
          })}
        </tbody>
      </table>
      <p className={styles.note}>Serve and return are on {onSurface(m.surface)} over the last 52 weeks.{few.map((s) => ` ${m[s].short} has only ${m[s].serve!.matches} matches there, so the model’s reasons leave those numbers out.`)}</p>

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
        <b className={`figures ${styles.share}`}>{share}%</b>
        of fans say {m[s].short}. {s === fav ? `The model agrees, at ${chanceHere(m, s)}%.` : `The model gives ${m[fav].short} ${chanceHere(m, fav)}%.`}
      </p>
    </section>
  );
}
