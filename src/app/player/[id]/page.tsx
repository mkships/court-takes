import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import button from "@/components/Button.module.css";
import { Icon } from "@/components/Icon";
import { PillLink } from "@/components/Pill";
import pill from "@/components/Pill.module.css";
import { ArguingPoints } from "@/components/ArguingPoints";
import { LocalTime } from "@/components/LocalTime";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import { PlayerSearch } from "@/components/PlayerSearch";
import { Results } from "@/components/Results";
import { ResultsComing } from "@/components/ResultsComing";
import { accountsReady } from "@/lib/account/auth";
import { myFollows } from "@/lib/follows/server";
import { dayName, place } from "@/lib/format";
import { photoOf } from "@/lib/photos";
import { loadCareer, type Career } from "@/lib/players/career";
import { owned } from "@/lib/players/lines";
import { findPeople, nextMatch } from "@/lib/players/read";
import { matchesIn, SLAMS, type Rates, type SlamYear, type Tally } from "@/lib/players/results";
import type { Surface } from "@/lib/types";
import { FollowButton } from "./FollowButton";
import { PlayersTabs } from "@/components/PlayersTabs";
import styles from "./player.module.css";
import { RatingChart } from "./RatingChart";

// Every player is looked up when asked for, so there is nothing to show ahead of time.
export const instant = false;

type Props = PageProps<"/player/[id]">;

const SURFACE: Record<Surface, string> = { hard: "Hard", clay: "Clay", grass: "Grass" };
const TABLED = ["hard", "clay", "grass"] as const;
/** A share from fewer matches than this is noise. */
const ENOUGH = 5;
const LATEST = 10;
const SLAM_YEARS = 6;

const record = (t: Tally) => (matchesIn(t) ? `${t.won}–${t.lost}` : "–");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await loadCareer((await params).id);
  if (!c) return {};
  return {
    title: c.player.name,
    description: `${owned(c.player.name)} rating on every surface, serve and return numbers, latest results and rivals. ${c.lines[0]?.claim ?? ""}`.trim(),
    alternates: { canonical: `/player/${c.player.id}` },
  };
}

export default async function PlayerPage({ params }: Props) {
  const { id } = await params;
  const c = await loadCareer(id);
  if (!c) {
    const people = await findPeople([id]);
    if (!people) notFound();
    return <ResultsComing people={people} />;
  }
  const { player, now } = c;
  const about = [player.tour, player.country, c.age !== null ? `${c.age} years old` : player.bornOn && `born ${player.bornOn.slice(0, 4)}`].filter(Boolean).join(", ");

  return (
    <>
      <PlayersTabs />
      <div className={`wrap ${styles.page}`}>
        <header className={styles.head}>
          {photoOf(player.id) ? (
            <div className={styles.photo}>
              <Image src={`/players/${player.id}-large.jpg`} alt={player.name} fill preload sizes="(max-width: 720px) 100vw, 400px" />
            </div>
          ) : (
            <PlayerPhoto player={player} size={96} />
          )}
          <div className={styles.title}>
            <h1>{player.name}</h1>
            <p className={styles.about}>{about}</p>
            <div className={styles.actions}>
              <Suspense>
                <Follow id={player.id} name={player.name} />
              </Suspense>
              <Link className={button.quiet} href={`/h2h?first=${player.id}`}>Compare <Icon name="arrow" size={18} /></Link>
            </div>
            <dl className={styles.facts}>
              {now?.rank && <Fact label="Official ranking" value={place(now.rank)} />}
              {c.active && now?.standings.overall.place && <Fact label="Our Elo" value={place(now.standings.overall.place)} />}
              <Fact label="Titles" value={String(c.titles)} />
              <Fact label="Slam titles" value={String(c.slamTitles)} />
              <Fact label="Won and lost" value={record(c.career)} />
            </dl>
          </div>
        </header>

        <Suspense>
          <Next id={player.id} />
        </Suspense>

        <div className={styles.columns}>
          <ArguingPoints lines={c.lines} className={styles.lines} />
          <div className={styles.main}>
            <Surfaces c={c} />
            <ServeAndReturn c={c} />
            <section aria-labelledby="latest">
              <h2 id="latest">{now ? "Latest results" : "Last results"}</h2>
              <Results results={c.latest.slice(0, LATEST)} player={player.id} />
              {c.latest.length > LATEST && (
                <details className={styles.more}>
                  <summary className={pill.pill}>Show {c.latest.length - LATEST} more <Icon name="down" size={16} /></summary>
                  <Results results={c.latest.slice(LATEST)} player={player.id} />
                </details>
              )}
            </section>
            {c.slams.length > 0 && (
              <section aria-labelledby="slams">
                <h2 id="slams">At the slams</h2>
                <Slams years={c.slams.slice(0, SLAM_YEARS)} />
                {c.slams.length > SLAM_YEARS && (
                  <details className={styles.more}>
                    <summary className={pill.pill}>Show {c.slams.length - SLAM_YEARS} earlier {c.slams.length - SLAM_YEARS === 1 ? "season" : "seasons"} <Icon name="down" size={16} /></summary>
                    <Slams years={c.slams.slice(SLAM_YEARS)} />
                  </details>
                )}
              </section>
            )}
            {c.seasons.length > 2 && (
              <section aria-labelledby="rating">
                <h2 id="rating">Rating by season</h2>
                <RatingChart seasons={c.seasons} name={player.name} />
                <p className={styles.note}>Everyone starts at 1,500. A win over a stronger player adds more. Only ratings from the same tour compare.</p>
              </section>
            )}
          </div>
          <section aria-labelledby="rivals" className={styles.rivals}>
            <h2 id="rivals">Most-played opponents</h2>
            <ul>
              {c.rivals.map((r) => (
                <li key={r.id}>
                  {r.known ? (
                    <Link href={`/h2h/${player.id}/${r.id}`} prefetch={false}>
                      <PlayerPhoto player={r} size={36} />
                      <span>{r.name}</span>
                      <b>{record(r)}</b>
                    </Link>
                  ) : (
                    <p>
                      <PlayerPhoto player={r} size={36} />
                      <span>{r.name}</span>
                      <b>{record(r)}</b>
                    </p>
                  )}
                </li>
              ))}
            </ul>
            <PlayerSearch label={`${player.short} against anyone`} tour={player.tour} against={player.id} />
          </section>
        </div>
        <p className={styles.note}>
          Tour-level singles, with results up to {dayName(c.newest, { day: "numeric", month: "long", year: "numeric" })}. Totals from earlier eras can differ slightly from the tours’ own.
        </p>
      </div>
    </>
  );
}

const Fact = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt>{label}</dt>
    <dd>{value}</dd>
  </div>
);

async function Follow({ id, name }: { id: string; name: string }) {
  if (!accountsReady()) return null;
  return <FollowButton id={id} name={name} following={(await myFollows()).some((p) => p.id === id)} />;
}

async function Next({ id }: { id: string }) {
  const m = await nextMatch(id);
  if (!m) return null;
  return (
    <p className={styles.next} data-surface={m.surface}>
      <span>
        <b>Next:</b> <Link href={`/h2h/${id}/${m.opponent.id}`}>{m.opponent.name}</Link>, {m.event}, {m.round.toLowerCase()}
      </span>
      <span>{m.startsAt ? <LocalTime iso={m.startsAt} /> : "Time to be set"}</span>
      {m.hasPreview && <PillLink href={`/match/${m.id}`}>Read the preview</PillLink>}
    </p>
  );
}

function Surfaces({ c }: { c: Career }) {
  const rated = c.active && c.now;
  return (
    <section aria-labelledby="surfaces">
      <h2 id="surfaces">By surface</h2>
      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <td />
              {rated && <><th scope="col">On the tour</th><th scope="col">Rating</th></>}
              {c.active && <th scope="col">52 weeks</th>}
              <th scope="col">Career</th>
              <th scope="col">Titles</th>
            </tr>
          </thead>
          <tbody>
            {c.surfaces.map((s) => (
              <tr key={s.surface} data-surface={s.surface}>
                <th scope="row"><i className={styles.court} />{SURFACE[s.surface]}</th>
                {rated && (
                  <>
                    <td className={styles.strong}>{place(rated.standings[s.surface].place!)}</td>
                    <td>{Math.round(rated.standings[s.surface].rating).toLocaleString("en")}</td>
                  </>
                )}
                {c.active && <td>{record(s.year)}</td>}
                <td>{record(s.career)}</td>
                <td>{s.titles}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const ROWS: { key: Exclude<keyof Rates, "matches">; label: string }[] = [
  { key: "serveWon", label: "Serve points won" },
  { key: "firstIn", label: "First serves in" },
  { key: "firstWon", label: "Won on first serve" },
  { key: "secondWon", label: "Won on second serve" },
  { key: "aces", label: "Aces per 100 serve points" },
  { key: "breaksSaved", label: "Break points saved" },
  { key: "returnWon", label: "Return points won" },
  { key: "breaksMade", label: "Break points won" },
];

function ServeAndReturn({ c }: { c: Career }) {
  if (c.rates.overall.matches < ENOUGH) return null;
  const show = (r: Rates | null, key: (typeof ROWS)[number]["key"]) => (!r || r.matches < ENOUGH || r[key] === null ? "–" : `${Math.round(r[key])}${key === "aces" ? "" : "%"}`);
  return (
    <section aria-labelledby="serve">
      <h2 id="serve">Serve and return</h2>
      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <td />
              <th scope="col">All</th>
              {c.averages && <th scope="col">Tour</th>}
              {TABLED.map((s) => <th key={s} scope="col">{SURFACE[s]}</th>)}
            </tr>
          </thead>
          <tbody>
            {ROWS.map(({ key, label }) => (
              <tr key={key}>
                <th scope="row">{label}</th>
                <td className={styles.strong}>{show(c.rates.overall, key)}</td>
                {c.averages && <td>{show(c.averages.overall, key)}</td>}
                {TABLED.map((s) => <td key={s}>{show(c.rates[s], key)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.note}>
        {c.active ? "The last 52 weeks" : "The career"}, from {c.rates.overall.matches.toLocaleString("en")} matches with these stats.{c.averages && " Tour is the average of everyone."}
      </p>
    </section>
  );
}

const SHORT: Record<string, { text: string; full: string }> = {
  W: { text: "Won", full: "Won the title" },
  F: { text: "Final", full: "Lost the final" },
  SF: { text: "SF", full: "Semi-final" },
  QF: { text: "QF", full: "Quarter-final" },
  R16: { text: "R16", full: "Last 16" },
  R32: { text: "R32", full: "Last 32" },
  R64: { text: "R64", full: "Last 64" },
  R128: { text: "R128", full: "Last 128" },
};

function Slams({ years }: { years: SlamYear[] }) {
  return (
    <table className={`${styles.table} ${styles.slams}`}>
      <thead>
        <tr>
          <td />
          {SLAMS.map((s) => <th key={s} scope="col">{s === "Australian Open" ? <><span className={styles.wide}>Australian Open</span><span className={styles.narrow}>Australia</span></> : s === "Roland Garros" ? <><span className={styles.wide}>Roland Garros</span><span className={styles.narrow}>Paris</span></> : s}</th>)}
        </tr>
      </thead>
      <tbody>
        {years.map((y) => (
          <tr key={y.season}>
            <th scope="row">{y.season}</th>
            {SLAMS.map((s) => {
              const r = y.reached[s];
              const at = r && SHORT[r];
              return <td key={s} className={r === "W" ? styles.strong : undefined}>{at ? <abbr title={at.full}>{at.text}</abbr> : <span className={styles.absent}>–</span>}</td>;
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
