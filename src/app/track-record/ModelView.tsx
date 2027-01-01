"use client";

import { useState } from "react";
import { PillLink } from "@/components/Pill";
import { Mark } from "@/components/Mark";
import { ScorePanel } from "@/components/ScorePanel";
import { longDay } from "@/lib/recap/day";
import { favouriteOf, isHit, percent, TOUR_CHOICES, type Stats, type Take, type TakeDay, type TourChoice } from "@/lib/record/model";
import type { Record } from "@/lib/record/read";
import { Switch } from "./Switch";
import { Toggle } from "./Toggle";
import styles from "./record.module.css";

const TOURS = TOUR_CHOICES.map((value) => ({ value, label: value === "Both" ? "Both tours" : value }));
const SHOW = (["All", "Hits", "Misses"] as const).map((value) => ({ value, label: value }));
type Show = (typeof SHOW)[number]["value"];

/** Until this many matches have finished, the percentages can swing on a single day. */
const EARLY = 100;

export function ModelView({ record, page, from }: { record: Record; page: { days: TakeDay[]; older: string | null }; from: string | null }) {
  const [tour, setTour] = useState<TourChoice>("Both");
  const [show, setShow] = useState<Show>("All");
  const stats = record.stats[tour];
  const waiting = record.waiting ? `${record.waiting} locked ${record.waiting === 1 ? "prediction is" : "predictions are"} waiting for a result.` : "";

  if (record.stats.Both.of + record.stats.Both.voids === 0)
    return (
      <div className={styles.empty}>
        <h2>The record starts at zero</h2>
        <p>Each prediction appears here once its match is over, hit or miss. {waiting}</p>
      </div>
    );

  const rate = percent(stats.right, stats.of);
  const misses = stats.of - stats.right;
  return (
    <>
      <div className={styles.filter}>
        <Switch label="Tour" options={TOURS} value={tour} onChange={setTour} />
      </div>
      <ScorePanel
        label="What CourtTake AI got right against what it expected"
        left={{ label: "It got right", figure: rate === null ? "–" : `${rate}%`, detail: `${stats.right} of ${stats.of}` }}
        right={{ label: "It expected", figure: stats.expected === null ? "–" : `${stats.expected}%`, detail: "average chance" }}
        leftAhead
        line={stats.of < EARLY ? `Too early to judge, after ${stats.of} ${stats.of === 1 ? "match" : "matches"}.` : "If its chances are honest, these two stay close."}
        detail={`${misses} ${misses === 1 ? "miss" : "misses"}, all listed below.`}
      />
      <div className={styles.two}>
        <Confidence stats={stats} />
        {stats.worst.length > 0 && <Worst stats={stats} />}
      </div>
      <section aria-labelledby="every">
        <div className={styles.listHead}>
          <h2 id="every">Every prediction</h2>
          <Switch label="Hits or misses" options={SHOW} value={show} onChange={setShow} />
        </div>
        <p className={styles.muted}>
          Grouped by the day a match started, in UTC. {waiting}
        </p>
        {from && (
          <PillLink href="/track-record" className={styles.older}>
            Back to the newest
          </PillLink>
        )}
        {page.days.map((d, i) => (
          <DayOfTakes key={d.day} day={d} tour={tour} show={show} open={i === 0} />
        ))}
        {page.older && (
          <PillLink onward href={`/track-record?before=${page.older}`} className={styles.older}>
            Older predictions
          </PillLink>
        )}
      </section>
    </>
  );
}

function Confidence({ stats }: { stats: Stats }) {
  return (
    <section aria-labelledby="confidence">
      <h2 id="confidence">When it says 75%, does it happen 75% of the time?</h2>
      <p className={styles.muted}>The bar is how often the favourite won. The upright line is what CourtTake AI said, on average.</p>
      <table className={styles.confidence}>
        <thead>
          <tr>
            <th scope="col">It said</th>
            <th scope="col" colSpan={2}>
              It happened
            </th>
            <th scope="col">Right</th>
          </tr>
        </thead>
        <tbody>
          {stats.buckets.map((b) => {
            const happened = percent(b.right, b.of);
            return (
              <tr key={b.label}>
                <th scope="row">
                  {b.label}
                  {b.said !== null && <span className="srOnly">, {b.said}% on average</span>}
                </th>
                <td>{happened === null ? "–" : `${happened}%`}</td>
                <td aria-hidden="true">
                  <div className={styles.track}>
                    {happened !== null && <span className={styles.bar} style={{ width: `${happened}%` }} />}
                    {b.said !== null && <span className={styles.said} style={{ left: `${b.said}%` }} />}
                  </div>
                </td>
                <td>
                  {b.right} of {b.of}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function Worst({ stats }: { stats: Stats }) {
  return (
    <section aria-labelledby="worst">
      <h2 id="worst">Its worst misses</h2>
      <p className={styles.muted}>The chance it gave the player who won.</p>
      <ol className={styles.worst}>
        {stats.worst.map((m) => (
          <li key={m.id}>
            <p>
              <strong>
                {m.winner} beat {m.loser}
              </strong>
              <span>
                {longDay(m.day)}, {m.tour}
              </span>
            </p>
            <strong className={styles.percent}>{m.chance}%</strong>
          </li>
        ))}
      </ol>
    </section>
  );
}

function DayOfTakes({ day, tour, show, open }: { day: TakeDay; tour: TourChoice; show: Show; open: boolean }) {
  const takes = day.takes.filter((t) => tour === "Both" || t.tour === tour);
  if (takes.length === 0) return null;
  const hits = takes.filter((t) => isHit(t) === true).length;
  const voids = takes.filter((t) => isHit(t) === null).length;
  const rows = takes.filter((t) => show === "All" || isHit(t) === (show === "Hits"));
  return (
    <details className={styles.day} open={open}>
      <summary>
        <strong>{longDay(day.day)}</strong>
        <span>
          {hits} of {takes.length - voids} right{voids > 0 && `, ${voids} void`}
        </span>
        <Toggle />
      </summary>
      {rows.length === 0 ? <p className={styles.muted}>No {show.toLowerCase()} this day.</p> : null}
      <ul>
        {rows.map((t) => (
          <Row key={t.id} take={t} />
        ))}
      </ul>
    </details>
  );
}

function Row({ take }: { take: Take }) {
  const hit = isHit(take);
  const { name, other, chance } = favouriteOf(take);
  return (
    <li>
      <Mark result={hit === null ? "void" : hit ? "right" : "wrong"} />
      <span className={styles.tour}>{take.tour}</span>
      <span className={styles.pair}>
        <strong>{name}</strong> over {other}
      </span>
      <strong className={styles.percent}>{chance}%</strong>
      <span className={styles.how}>{how(take, hit, other)}</span>
    </li>
  );
}

function how({ outcome }: Take, hit: boolean | null, other: string) {
  if (!outcome) return "Called off, so it doesn’t count";
  if (outcome.kind === "walkover") return "Walkover, so it doesn’t count";
  const end = hit === null ? " Retired early, so it doesn’t count" : outcome.kind === "retired" ? " Retired" : "";
  return `${hit === false ? `${other} won ` : ""}${outcome.score}${end}`;
}
