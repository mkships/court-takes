import { useEffect, useRef, type CSSProperties } from "react";
import { Ball } from "@/components/Ball";
import { Icon } from "@/components/Icon";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import type { Side } from "@/lib/types";
import type { MatchOutlook, PlayedMatch } from "@/lib/what-if/match-math";
import { isPlayed, sideName, type Matchup } from "@/lib/what-if/matchup";
import { howUsual, numbersFor, reasonsFor, storyFor } from "@/lib/what-if/story";
import { caseFor, caseRows, type Facts } from "@/lib/what-if/why";
import { ChanceCourt } from "./ChanceCourt";
import styles from "./Explained.module.css";
import { Courts, Facing, Versus } from "./Figures";

const flip = (side: Side): Side => (side === "a" ? "b" : "a");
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
  const { surface, bestOf } = matchup;
  const { tour } = matchup.a.player;
  const name = (side: Side) => sideName(matchup, side);
  const lead: Side = chance >= 50 ? "a" : "b";
  const top = Math.max(chance, 100 - chance);
  const story = played && storyFor(matchup, played);
  const reasons = played ? reasonsFor(matchup) : undefined;
  // Waits for the facts, so the reasons never change under the reader.
  const why = played && facts !== undefined ? caseFor(matchup, facts ?? undefined) : undefined;
  const blank = caseRows(surface).map((label) => ({ label, a: "–", b: "–", better: null }));
  const whole = (n: number) => `${Math.round(n * 100)}%`;
  const likely = Math.max(...outlook.setScores.map((s) => s.chance));
  const won = (side: Side) => played?.sets.filter((s) => (side === "a" ? s.a > s.b : s.b > s.a)).length;

  // The pictures move when the fan gets to them, not while they are still below the screen.
  const key = isPlayed(matchup) ? `${matchup.ticket}-${surface}-${bestOf}` : "blank";
  const root = useRef<HTMLDivElement>(null);
  const ready = why !== undefined;
  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && (e.target.setAttribute("data-seen", ""), seen.unobserve(e.target))),
      { threshold: 0.2 },
    );
    root.current?.querySelectorAll("[data-scene]").forEach((scene) => seen.observe(scene));
    return () => seen.disconnect();
  }, [key, ready]);

  return (
    <div className={styles.explained} data-played={played ? "" : undefined} key={key} ref={root}>
      <section>
        <h2>{why?.title ?? "Why one of them is the favourite"}</h2>
        <p className={styles.lead}>{why?.lead ?? "Pick a player to see what each of them has going for them, and how the chance is worked out."}</p>
        <div className={styles.rally} data-scene key={why ? "why" : "wait"}>
          <ChanceCourt matchup={matchup} chance={why && chance} />
        </div>
        <p className={styles.key}>{!why || chance === 50 ? "The net is 50%." : `The net is 50%. The deeper the ball is in ${name(flip(lead))}’s half, the better for ${name(lead)}.`}</p>
      </section>

      <section>
        <h2>{why && chance !== 50 ? `How it adds up to ${top}%` : "How it adds up"}</h2>
        <p className={styles.key}>Two equal players start at 50%. Each of these adds to {why ? `${name(lead)}’s` : "the favourite’s"} chance or takes from it.</p>
        <ol className={styles.steps}>
          {(reasons ?? WAITING).map((r, i) => {
            const before = i ? (reasons?.[i - 1].after ?? 50) : 50;
            const push = "after" in r ? r.after - before : undefined;
            return (
              <li key={r.kind}>
                <h3>
                  <Icon name={r.kind === "level" ? "form" : r.kind === "surface" ? surface : "history"} size={22} />
                  <span>{r.label}</span>
                  <b>{push === undefined ? "–" : push > 0 ? `+${push}` : push < 0 ? `−${-push}` : "0"}</b>
                </h3>
                {"after" in r && (
                  <p className={styles.sum}>
                    {before}% <Icon name="next" size={16} /> <b>{r.after}%</b>
                  </p>
                )}
                <p>{"text" in r && r.text}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <section className={`${styles.pair} ${styles.cases}`}>
        {(["a", "b"] as const).map((side) => (
          <div key={side}>
            <h2>
              <PlayerPhoto player={matchup[side].player} size={44} />
              <span>The case for {name(side)}</span>
            </h2>
            <ul>
              {(why?.points[side] ?? [undefined, undefined, undefined]).map((point, i) => (
                <li key={`${why ? "why" : "wait"}-${i}`} data-scene>
                  <h3>{point?.claim ?? "–"}</h3>
                  {point?.figure && <Versus figure={point.figure} tour={tour} mine={name(side)} theirs={name(flip(side))} />}
                  <p>{point?.proof}</p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <div className={styles.pair}>
        {(!why || why.rows.length > 0) && (
          <section data-scene key={why ? "why" : "wait"}>
            <h2>The two versions</h2>
            <p className={styles.under}>Real results from those years. In brackets, how far above or below the tour of the time.</p>
            <Facing tour={tour} a={name("a")} b={name("b")} rows={why?.rows ?? blank} />
          </section>
        )}
        <section>
          <h2>On every court</h2>
          <p className={styles.under}>Chance that {name("a")} wins.</p>
          <Courts name={name("a")} matchup={matchup} played={!!played} />
        </section>
      </div>

      <section className={styles.half}>
        <h2>{story?.title ?? "How this match goes"}</h2>
        <p className={styles.lead}>{story?.lead ?? "Pick a player to see every game of every set, and what decided it."}</p>
        <ol className={styles.sets} data-scene style={{ "--sets": bestOf } as CSSProperties}>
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
        <section data-scene>
          <h2>This match in numbers</h2>
          <Facing tour={tour} a={name("a")} b={name("b")} rows={numbersFor(played)} />
        </section>
        <section data-scene>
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
                        {s.a === won("a") && s.b === won("b") && <Ball size={26} drop />}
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
