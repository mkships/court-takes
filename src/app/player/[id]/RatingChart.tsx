"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import type { SeasonRating } from "@/lib/players/read";
import styles from "./player.module.css";

const [WIDTH, HEIGHT, TOP, BOTTOM, LEFT, RIGHT] = [720, 240, 16, 36, 60, 12];

/** The rating at the end of each season. A season with too few matches has none, so the line breaks there. */
export function RatingChart({ seasons, name }: { seasons: SeasonRating[]; name: string }) {
  const best = seasons.reduce((high, s, i) => (s.rating > seasons[high]!.rating ? i : high), 0);
  const [at, setAt] = useState<number>();
  const shown = seasons[at ?? best]!;

  const first = seasons[0]!.season;
  const last = seasons.at(-1)!.season;
  const low = Math.floor(Math.min(...seasons.map((s) => s.rating)) / 100) * 100;
  const high = Math.ceil(Math.max(...seasons.map((s) => s.rating)) / 100) * 100;
  const x = (season: number) => LEFT + ((season - first) / (last - first)) * (WIDTH - LEFT - RIGHT);
  const y = (rating: number) => TOP + ((high - rating) / (high - low)) * (HEIGHT - TOP - BOTTOM);
  const path = seasons.map((s, i) => `${i && seasons[i - 1]!.season === s.season - 1 ? "L" : "M"}${x(s.season)} ${y(s.rating)}`).join("");
  const step = high - low > 500 ? 200 : 100;
  const lines = Array.from({ length: Math.floor((high - low) / step) + 1 }, (_, i) => low + i * step);
  const every = Math.ceil((last - first + 1) / 8);

  function move(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const season = first + ((((event.clientX - box.left) / box.width) * WIDTH - LEFT) / (WIDTH - LEFT - RIGHT)) * (last - first);
    setAt(seasons.reduce((near, s, i) => (Math.abs(s.season - season) < Math.abs(seasons[near]!.season - season) ? i : near), 0));
  }
  function step1(event: KeyboardEvent) {
    const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!by) return;
    event.preventDefault();
    setAt(Math.min(seasons.length - 1, Math.max(0, (at ?? best) + by)));
  }

  return (
    <figure className={styles.chart}>
      <figcaption>
        <b>{Math.round(shown.rating).toLocaleString("en")}</b> at the end of {shown.season}
        {shown === seasons[best] && ", the best year-end rating"}
      </figcaption>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`${name}, rating by season. The arrow keys move between seasons.`} tabIndex={0} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(undefined)} onKeyDown={step1} onBlur={() => setAt(undefined)}>
        {lines.map((r) => (
          <g key={r}>
            <line className={styles.grid} x1={LEFT} x2={WIDTH - RIGHT} y1={y(r)} y2={y(r)} />
            <text x={LEFT - 8} y={y(r) + 4} textAnchor="end">{r}</text>
          </g>
        ))}
        {Array.from({ length: last - first + 1 }, (_, i) => first + i).filter((s) => (last - s) % every === 0).map((s) => (
          <text key={s} x={x(s)} y={HEIGHT - 6} textAnchor={s === last ? "end" : "middle"}>{s}</text>
        ))}
        {at !== undefined && <line className={styles.cross} x1={x(shown.season)} x2={x(shown.season)} y1={TOP} y2={HEIGHT - BOTTOM} />}
        <path className={styles.trend} d={path} />
        <circle className={styles.point} cx={x(shown.season)} cy={y(shown.rating)} r="5" />
      </svg>
      <table className="srOnly">
        <caption>Rating at the end of each season</caption>
        <tbody>{seasons.map((s) => <tr key={s.season}><th scope="row">{s.season}</th><td>{Math.round(s.rating)}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
