import type { CSSProperties } from "react";
import { Ball } from "@/components/Ball";
import type { BestOf, Side, Surface, Tour } from "@/lib/types";
import { percentFor, SURFACES, type Matchup } from "@/lib/what-if/matchup";
import { SLAMS, type Figure, type Slam } from "@/lib/what-if/why";
import styles from "./Figures.module.css";
import { Trophy } from "@/components/Trophy";

const width = (share: number) => ({ "--share": Math.max(0, Math.min(1, share)) }) as CSSProperties;

/** A trophy for every title, slam by slam. `named` puts the count and the name behind each kind. */
function Trophies({ slams, tour, size, named }: { slams: Slam[]; tour: Tour; size: number; named?: boolean }) {
  return (
    <span className={styles.trophies} data-named={named || undefined}>
      {SLAMS.map((slam) => ({ slam, won: slams.filter((s) => s === slam).length }))
        .filter(({ won }) => won > 0)
        .map(({ slam, won }) => (
          <span key={slam}>
            {Array.from({ length: won }, (_, i) => (
              <Trophy key={i} slam={slam} tour={tour} size={size} />
            ))}
            {named && (
              <span>
                {won} {slam}
              </span>
            )}
          </span>
        ))}
    </span>
  );
}

/** One reason as a picture: a trophy for every slam, or a bar for each player. The sentence under it says the same in words. */
export function Versus({ figure, tour, mine, theirs }: { figure: Figure; tour: Tour; mine: string; theirs: string }) {
  if (figure.unit === "slams")
    return (
      <div className={styles.versus} aria-hidden="true">
        {[
          { name: mine, slams: figure.mine },
          { name: theirs, slams: figure.theirs },
        ].map(({ name, slams }, i) => (
          <div key={i} data-slams>
            <span>{name}</span>
            {slams.length ? <Trophies slams={slams} tour={tour} size={28} named /> : "None"}
          </div>
        ))}
      </div>
    );
  const { unit } = figure;
  const full = unit === "share" ? 100 : unit === "tour" ? Math.max(10, figure.mine, figure.theirs) : Math.max(figure.mine, figure.theirs, 1);
  const text = (n: number) => (unit === "share" ? `${n}%` : unit === "tour" ? (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0") : n);
  return (
    <div className={styles.versus} aria-hidden="true">
      {[
        { name: mine, n: figure.mine },
        { name: theirs, n: figure.theirs },
      ].map(({ name, n }, i) => (
        <div key={i}>
          <span>{name}</span>
          <span className={styles.bar} style={width(n / full)}>
            <i />
            <b>{text(n)}</b>
          </span>
        </div>
      ))}
    </div>
  );
}

export interface FacingRow {
  label: string;
  a: string;
  b: string;
  better: Side | null;
  bars?: Record<Side, number>;
  /** Drawn as trophies instead of a bar. */
  slams?: Record<Side, Slam[]>;
}

/** Two players' numbers facing each other. The bars grow from the middle, and the better one is dark. */
export function Facing({ a, b, rows, tour }: { a: string; b: string; rows: FacingRow[]; tour: Tour }) {
  const bar = (row: FacingRow, side: Side) =>
    row.slams ? (
      <span className={styles.shelf} data-side={side} aria-hidden="true">
        <Trophies slams={row.slams[side]} tour={tour} size={24} />
      </span>
    ) : (
      <i className={styles.arm} data-side={side} style={width(row.bars?.[side] ?? 0)} aria-hidden="true" />
    );
  return (
    <table className={styles.facing}>
      <thead>
        <tr>
          <th scope="col">{a}</th>
          <th scope="col">
            <span className="srOnly">Compared</span>
          </th>
          <th scope="col">{b}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <td data-behind={row.better === "b" || undefined}>
              {row.a}
              {bar(row, "a")}
            </td>
            <th scope="row">{row.label}</th>
            <td data-behind={row.better === "a" || undefined}>
              {row.b}
              {bar(row, "b")}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const LENGTHS: BestOf[] = [3, 5];
const SURFACE_NAMES: Record<Surface, string> = { hard: "Hard", clay: "Clay", grass: "Grass" };

/** The same two players on the three courts. The ball lies where the chance is, as in the rally. */
export function Courts({ name, matchup, played }: { name: string; matchup: Matchup; played: boolean }) {
  const chance = (surface: Surface, bestOf: BestOf) => percentFor({ ...matchup, surface, bestOf });
  return (
    <ul className={styles.courts} aria-label={`Chance that ${name} wins`}>
      {SURFACES.map((s) => (
        <li key={s} data-surface={s}>
          <span className={styles.court} aria-hidden="true">
            <svg viewBox="0 0 156 72" preserveAspectRatio="none">
              <path d="M1 1h154v70h-154zM1 10h154M1 62h154M36 10v52M120 10v52M36 36h84" />
              <path d="M78 0v72" />
            </svg>
            <span>
              <i style={{ left: `${played ? chance(s, matchup.bestOf) : 50}%` }}>
                <Ball size={24} />
              </i>
            </span>
          </span>
          <h3>
            {SURFACE_NAMES[s]}
            {played && s === matchup.surface && <small>This match</small>}
          </h3>
          <dl>
            {LENGTHS.map((n) => (
              <div key={n} data-now={(played && n === matchup.bestOf) || undefined}>
                <dt>Best of {n}</dt>
                <dd>{played ? `${chance(s, n)}%` : "–"}</dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  );
}
