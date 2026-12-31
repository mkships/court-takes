import type { CSSProperties } from "react";
import { Ball } from "@/components/Ball";
import type { BestOf, Side, Surface } from "@/lib/types";
import { percentFor, SURFACES, type Matchup } from "@/lib/what-if/matchup";
import type { Figure } from "@/lib/what-if/why";
import styles from "./Figures.module.css";

const width = (share: number) => ({ "--share": Math.max(0, Math.min(1, share)) }) as CSSProperties;

function Cup() {
  return (
    <svg width="22" height="24" viewBox="0 0 22 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 2.5h10v7.2a5 5 0 0 1-10 0z" fill="var(--ball)" />
      <path d="M6 4.6H2.6c0 3.2 1.2 5 3.6 5.4M16 4.6h3.4c0 3.2-1.2 5-3.6 5.4M11 14.7v4M7 21.5h8M8.2 21.5c0-1.9 1-2.8 2.8-2.8s2.8.9 2.8 2.8" />
    </svg>
  );
}

/** One reason as a picture: a cup for every slam, or a bar for each player. The sentence under it says the same in words. */
export function Versus({ figure, mine, theirs }: { figure: Figure; mine: string; theirs: string }) {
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
          {unit === "slams" ? (
            <span className={styles.cups}>{n ? Array.from({ length: n }, (_, c) => <Cup key={c} />) : "None"}</span>
          ) : (
            <span className={styles.bar} style={width(n / full)}>
              <i />
              <b>{text(n)}</b>
            </span>
          )}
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
}

/** Two players' numbers facing each other. The bars grow from the middle, and the better one is dark. */
export function Facing({ a, b, rows }: { a: string; b: string; rows: FacingRow[] }) {
  const bar = (row: FacingRow, side: Side) => <i className={styles.arm} data-side={side} style={width(row.bars?.[side] ?? 0)} aria-hidden="true" />;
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
