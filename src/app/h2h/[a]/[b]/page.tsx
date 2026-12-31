import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArguingPoints } from "@/components/ArguingPoints";
import { ChanceBar } from "@/components/ChanceBar";
import { Compare, type CompareRow } from "@/components/Compare";
import { PhotoPair } from "@/components/PlayerPhoto";
import { PlayerSearch } from "@/components/PlayerSearch";
import { Results } from "@/components/Results";
import { ResultsComing } from "@/components/ResultsComing";
import { dayName, place, plural } from "@/lib/format";
import { loadHeadToHead, type Corner, type HeadToHead } from "@/lib/h2h/load";
import { findPeople } from "@/lib/players/read";
import { matchesIn, SURFACES } from "@/lib/players/results";
import type { Surface } from "@/lib/types";
import { PlayersTabs } from "@/components/PlayersTabs";
import styles from "../../h2h.module.css";

// Any two players can be asked for, so there is nothing to show ahead of time.
export const instant = false;

type Props = PageProps<"/h2h/[a]/[b]">;

const SURFACE: Record<Surface, string> = { hard: "Hard", clay: "Clay", grass: "Grass" };
/** A share from fewer matches than this is noise. */
const ENOUGH = 5;
const SHOWN = 12;

async function read(params: Props["params"]) {
  const { a, b } = await params;
  return loadHeadToHead(a, b);
}

function standing({ a, b, total }: HeadToHead) {
  const [x, y] = [a.player.short, b.player.short];
  if (!matchesIn(total)) return `${x} and ${y} have never met.`;
  if (total.won === total.lost) return `${x} and ${y} are level at ${total.won}–${total.lost}.`;
  return total.won > total.lost ? `${x} leads ${y} ${total.won}–${total.lost}.` : `${y} leads ${x} ${total.lost}–${total.won}.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const h = await read(params);
  if (!h) return {};
  const [first, second] = [h.a.player.id, h.b.player.id].sort();
  return {
    title: `${h.a.player.short} v ${h.b.player.short} head-to-head`,
    description: `${standing(h)} Every meeting, and the win chance on each surface today.`,
    // Both orders show the same two players, so search engines keep one.
    alternates: { canonical: `/h2h/${first}/${second}` },
  };
}

export default async function HeadToHeadPage({ params }: Props) {
  const h = await read(params);
  if (!h) {
    const { a: one, b: two } = await params;
    const people = await findPeople([one, two]);
    if (!people) notFound();
    return <ResultsComing people={people} />;
  }
  const { a, b, total } = h;
  const met = matchesIn(total);

  return (
    <>
      <PlayersTabs />
      <div className={`wrap ${styles.page}`}>
        <h1 className="srOnly">{a.player.name} v {b.player.name}</h1>
        <div className={styles.columns}>
          <div className={styles.top}>
            <PhotoPair players={[a.player, b.player]} />
            <div className={styles.versus}>
              <Name corner={a} />
              <p className={styles.score}>
                <span className="srOnly">{standing(h)}</span>
                <b aria-hidden="true" data-ahead={total.won >= total.lost}>{total.won}</b>
                <b aria-hidden="true" data-ahead={total.lost >= total.won}>{total.lost}</b>
              </p>
              <Name corner={b} />
            </div>
            {met > 0 && <ChanceBar a={(100 * total.won) / met} />}
            <p className={styles.sum}>{met ? `${standing(h)} ${met} ${plural(met, "meeting")} since ${h.meetings.at(-1)!.season}.` : `${standing(h)} The first one is still to come.`}</p>
          </div>

          <ArguingPoints lines={h.lines} className={styles.lines} />

          <div className={styles.main}>
            <Chances h={h} />
            {h.splits.length > 0 && (
              <section aria-labelledby="splits">
                <h2 id="splits">Where the wins came from</h2>
                <Compare names a={a.player.short} b={b.player.short} rows={h.splits.map((s) => ({ ...s, better: s.a === s.b ? undefined : s.a > s.b ? "a" : "b" }))} />
              </section>
            )}
            {h.meetings.length > 0 && (
              <section aria-labelledby="meetings">
                <h2 id="meetings">Every meeting</h2>
                <Results results={h.meetings.slice(0, SHOWN)} />
                {h.meetings.length > SHOWN && (
                  <details className={styles.more}>
                    <summary>Show {h.meetings.length - SHOWN} more</summary>
                    <Results results={h.meetings.slice(SHOWN)} />
                  </details>
                )}
              </section>
            )}
          </div>

          <aside className={styles.side} aria-label="The two players">
            <Now a={a} b={b} />
            <PlayerSearch label={`${a.player.short} against anyone`} tour={a.player.tour} against={a.player.id} />
            <PlayerSearch label={`${b.player.short} against anyone`} tour={b.player.tour} against={b.player.id} />
          </aside>
        </div>
        <p className={styles.note}>Tour-level singles. Walkovers are listed but not counted.</p>
      </div>
    </>
  );
}

function Name({ corner: { player } }: { corner: Corner }) {
  const surname = player.name.endsWith(player.short) ? player.short : player.name.split(" ").slice(1).join(" ") || player.name;
  const given = player.name.slice(0, player.name.length - surname.length).trim();
  return (
    <Link href={`/player/${player.id}`} className={styles.name}>
      <span>{given}</span>
      <strong>{surname}</strong>
    </Link>
  );
}

function Chances({ h: { a, b, chance } }: { h: HeadToHead }) {
  if (!chance) {
    if (!a.hasPeak || !b.hasPeak) return null;
    return (
      <section aria-labelledby="chance">
        <h2 id="chance">Who wins at their best?</h2>
        <p className={styles.text}>There is no win chance for today, because {a.now || b.now ? `${(a.now ? b : a).player.short} has` : "both have"} stopped playing. What If can still put their best years on one court.</p>
        <Link className={styles.link} href={`/what-if?${new URLSearchParams({ a: `${a.player.id}-peak`, b: `${b.player.id}-peak`, surface: "hard", sets: "3" })}`}>Play it in What If</Link>
      </section>
    );
  }
  const { usual, slam } = chance;
  return (
    <section aria-labelledby="chance">
      <h2 id="chance">If they met today</h2>
      <ul className={styles.chances}>
        {SURFACES.map((s) => (
          <li key={s}>
            <b data-ahead={usual[s] >= 50}><span className="srOnly">{a.player.short} </span>{usual[s]}%</b>
            <span>{SURFACE[s]}</span>
            <b data-ahead={usual[s] <= 50}><span className="srOnly">{b.player.short} </span>{100 - usual[s]}%</b>
            <ChanceBar a={usual[s]} />
          </li>
        ))}
      </ul>
      <p className={styles.note}>
        The model’s win chance over best of three sets.
        {slam && ` Over five sets at a slam, ${a.player.short} has ${slam.hard}% on hard courts, ${slam.clay}% on clay and ${slam.grass}% on grass.`} It comes from the ratings alone and does not count their meetings separately.
      </p>
      <Link className={styles.link} href={`/what-if?${new URLSearchParams({ a: `${a.player.id}-now`, b: `${b.player.id}-now`, surface: "hard", sets: "3" })}`}>Play it in What If</Link>
    </section>
  );
}

function Now({ a, b }: { a: Corner; b: Corner }) {
  const row = (label: string, x: number | null | undefined, y: number | null | undefined, show: (n: number) => string = String, low = false): CompareRow | null => {
    if (x == null || y == null) return null;
    return { label, a: show(x), b: show(y), better: x === y ? undefined : x > y !== low ? "a" : "b" };
  };
  const rate = (c: Corner, key: "serveWon" | "returnWon") => (c.rates.matches < ENOUGH || c.rates[key] === null ? null : Math.round(c.rates[key]));
  const percent = (n: number) => `${n}%`;
  const rows = [
    row("World ranking", a.now?.rank, b.now?.rank, String, true),
    row("Our ratings", a.now?.standings.overall.place, b.now?.standings.overall.place, place, true),
    ...SURFACES.map((s) => row(`On ${s === "hard" ? "hard courts" : s}`, a.now?.standings[s].place, b.now?.standings[s].place, place, true)),
    a.now && b.now ? row("Won of last ten", a.lastTen.won, b.lastTen.won) : null,
    row("Serve points won", rate(a, "serveWon"), rate(b, "serveWon"), percent),
    row("Return points won", rate(a, "returnWon"), rate(b, "returnWon"), percent),
    row("Titles", a.titles, b.titles),
    row("Slam titles", a.slamTitles, b.slamTitles),
    row("Matches won", a.career.won, b.career.won),
  ].filter((r) => r !== null);
  const stats = rate(a, "serveWon") !== null && rate(b, "serveWon") !== null;
  const asOf = a.now && b.now?.asOf;
  return (
    <section aria-labelledby="side">
      <h2 id="side">Side by side</h2>
      <Compare names a={a.player.short} b={b.player.short} rows={rows} />
      {(stats || asOf) && (
        <p className={styles.note}>
          {stats && "Serve and return cover the last 52 weeks. "}
          {asOf && `Ratings are from ${dayName(asOf, { day: "numeric", month: "long", year: "numeric" })}.`}
        </p>
      )}
    </section>
  );
}
