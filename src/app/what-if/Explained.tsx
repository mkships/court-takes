import type { CSSProperties } from "react";
import { Compare } from "@/components/Compare";
import { Icon } from "@/components/Icon";
import type { BestOf, Side, Surface } from "@/lib/types";
import type { MatchOutlook, PlayedMatch } from "@/lib/what-if/match-math";
import { isPlayed, percentFor, sideName, SURFACES, type Matchup } from "@/lib/what-if/matchup";
import { howUsual, numbersFor, reasonsFor, storyFor } from "@/lib/what-if/story";
import { caseFor, caseRows, type Facts } from "@/lib/what-if/why";
import styles from "./Explained.module.css";

const SURFACE_NAMES: Record<Surface, string> = { hard: "Hard", clay: "Clay", grass: "Grass" };
const LENGTHS: BestOf[] = [3, 5];
const WAITING = [
  { kind: "level", label: "The level" },
  { kind: "surface", label: "The court" },
  { kind: "length", label: "The length" },
] as const;

/**
 * Everything about a match, in two halves. First why the favourite wins it that often: what each player has going for
 * them, and how the chance is built up. Then this one simulation: how it went and how usual that is. Before a pick the
 * same parts are there with nothing in them.
 */
export function Explained({ matchup, played, chance, outlook, facts }: { matchup: Matchup; played?: PlayedMatch; chance: number; outlook: MatchOutlook; facts?: Facts | null }) {
  const { a, b, surface, bestOf } = matchup;
  const name = (side: Side) => sideName(matchup, side);
  const percent = { a: chance, b: 100 - chance };
  const lead: Side = chance >= 50 ? "a" : "b";
  const story = played && storyFor(matchup, played);
  const reasons = played ? reasonsFor(matchup) : undefined;
  // Waits for the facts, so the reasons never change under the reader.
  const why = played && facts !== undefined ? caseFor(matchup, facts ?? undefined) : undefined;
  const blank = caseRows(surface).map((label) => ({ label, a: "–", b: "–", better: null }));
  const whole = (n: number) => `${Math.round(n * 100)}%`;
  const likely = Math.max(...outlook.setScores.map((s) => s.chance));
  const won = (side: Side) => played?.sets.filter((s) => (side === "a" ? s.a > s.b : s.b > s.a)).length;

  return (
    <div className={styles.explained} data-played={played ? "" : undefined} key={isPlayed(matchup) ? matchup.ticket : "blank"}>
      <section>
        <h2>{why?.title ?? "Why one of them is the favourite"}</h2>
        <p className={styles.lead}>{why?.lead ?? "Pick a player to see what each of them has going for them, and how the chance is worked out."}</p>
        <div className={`${styles.pair} ${styles.cases}`}>
          {(["a", "b"] as const).map((side) => (
            <div key={side}>
              <h3 data-lead={(why && side === lead && chance !== 50) || undefined}>
                <span>The case for {name(side)}</span>
                <b>{why ? `${percent[side]}%` : "–"}</b>
              </h3>
              <ul>
                {(why?.points[side] ?? [undefined, undefined, undefined]).map((point, i) => (
                  <li key={i}>
                    <strong>{point?.claim ?? "–"}</strong>
                    <p>{point?.proof}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <div className={styles.pair}>
        {(!why || why.rows.length > 0) && (
          <section>
            <h2>The two versions</h2>
            <p className={styles.under}>Real results from those years. In brackets, how far above or below the tour of the time.</p>
            <Compare names a={name("a")} b={name("b")} rows={why?.rows ?? blank} />
          </section>
        )}
        <section>
          <h2>{why && chance !== 50 ? `Where the ${percent[lead]}% comes from` : "Where the chance comes from"}</h2>
          <p className={styles.under}>Two equal players start at 50%. Each step shows {why ? `${name(lead)}’s` : "the favourite’s"} chance so far.</p>
          <ol className={styles.steps}>
            {(reasons ?? WAITING).map((r) => (
              <li key={r.kind}>
                <Icon name={r.kind === "level" ? "form" : r.kind === "surface" ? surface : "history"} size={22} />
                <div>
                  <h3>{r.label}</h3>
                  <p>{"text" in r && r.text}</p>
                </div>
                <b>{"after" in r ? `${r.after}%` : "–"}</b>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section>
        <h2>On every court</h2>
        <div className={styles.courts}>
          <table className={styles.table}>
            <caption>Chance that {name("a")} wins</caption>
            <thead>
              <tr>
                <th scope="col">Length</th>
                {SURFACES.map((s) => (
                  <th key={s} scope="col">
                    <Icon name={s} size={18} />
                    {SURFACE_NAMES[s]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {LENGTHS.map((n) => (
                <tr key={n}>
                  <th scope="row">Best of {n}</th>
                  {SURFACES.map((s) => (
                    <td key={s} data-current={(played && s === surface && n === bestOf) || undefined}>
                      {played ? `${percentFor({ a, b, surface: s, bestOf: n })}%` : "–"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles.half}>
        <h2>{story?.title ?? "How this match goes"}</h2>
        <p className={styles.lead}>{story?.lead ?? "Pick a player to see every game of every set, and what decided it."}</p>
        <ol className={styles.sets} style={{ "--sets": bestOf } as CSSProperties}>
          {Array.from({ length: bestOf }, (_, i) => {
            const set = played?.sets[i];
            const told = story?.sets[i];
            return (
              <li key={i} data-empty={!set || undefined}>
                <h3>
                  <span>Set {i + 1}</span>
                  {set && (
                    <b>
                      {set.a}–{set.b}
                    </b>
                  )}
                </h3>
                <div className={styles.flow} aria-hidden="true">
                  {told?.games.map((g, n) => (
                    <i key={n} data-side={g.winner} data-lead={g.winner === lead || undefined} data-swing={g.tiebreak || g.winner !== g.server ? "" : undefined} />
                  ))}
                </div>
                <p>{told?.text ?? (played ? "Not needed." : "")}</p>
              </li>
            );
          })}
        </ol>
        <p className={styles.key}>
          Each bar is a game, {name("a")}’s above the line and {name("b")}’s below. A tall bar is a break of serve or a tiebreak.
        </p>
      </section>

      <div className={styles.pair}>
        <section>
          <h2>This match in numbers</h2>
          <Compare names a={name("a")} b={name("b")} rows={numbersFor(played)} />
        </section>
        <section>
          <h2>How often it ends like this</h2>
          <p className={styles.under}>{played ? howUsual(matchup, played, outlook) : "Every score it could end with."}</p>
          <ol className={styles.bars}>
            {outlook.setScores.map((s) => {
              const winner: Side = s.a > s.b ? "a" : "b";
              return (
                <li
                  key={`${s.a}-${s.b}`}
                  data-lead={(played && winner === lead) || undefined}
                  data-first={(winner === "b" && s.a === (bestOf - 1) / 2) || undefined}
                  data-this={(played && s.a === won("a") && s.b === won("b")) || undefined}
                >
                  <span className={styles.column}>
                    {played && (
                      <>
                        <span>{whole(s.chance)}</span>
                        <span className={styles.bar} style={{ height: `${Math.round((s.chance / likely) * 80)}%` }} />
                      </>
                    )}
                  </span>
                  <span className={styles.score}>
                    <span className="srOnly">{name(winner)} wins </span>
                    {Math.max(s.a, s.b)}–{Math.min(s.a, s.b)}
                  </span>
                </li>
              );
            })}
          </ol>
          <div className={styles.legend} aria-hidden="true">
            <span>{name("a")} wins</span>
            <span>{name("b")} wins</span>
          </div>
        </section>
      </div>
    </div>
  );
}
