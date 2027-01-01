import { Besley } from "next/font/google";
import type { CSSProperties } from "react";
import type { Side, Surface } from "@/lib/types";
import type { MatchOutlook, PlayedMatch } from "@/lib/what-if/match-math";
import { inSets, nameSize, shortName, sideName, stubName, ticketNumber, type Matchup } from "@/lib/what-if/matchup";
import { howOften } from "@/lib/what-if/story";
import styles from "./Ticket.module.css";

// A Clarendon, the letter that old tickets and posters were printed in.
const besley = Besley({ subsets: ["latin", "latin-ext"], variable: "--font-besley", preload: false });

const COURTS: Record<Surface, string> = { hard: "Hard court", clay: "Clay court", grass: "Grass court" };

/** Each set is printed a moment after the one before, and `--i` is its place in that queue. */
const turn = (i: number) => ({ "--i": i }) as CSSProperties;

/**
 * The Vintage Match Ticket: one simulated match, CourtTake AI's chance and the fan's pick, all in the court's colour.
 * Without `played` it is blank and gives nothing away.
 */
export function Ticket({ matchup, played, chance, outlook }: { matchup: Matchup; played?: PlayedMatch; chance: number; outlook: MatchOutlook }) {
  const { surface, bestOf, ticket, take } = matchup;
  const favourite: Side | undefined = chance === 50 ? undefined : chance > 50 ? "a" : "b";
  const result = played ? `${sideName(matchup, played.winner)} ${inSets(played.sets.length)}` : "Who wins?";
  const sets = Array.from({ length: bestOf }, (_, i) => played?.sets[i]);

  return (
    <article className={`${besley.variable} ${styles.ticket}`} data-played={played ? "" : undefined} aria-label={played && ticket !== undefined ? `Ticket number ${ticketNumber(ticket)}` : "A blank ticket"}>
      <div className={styles.main}>
        <header className={styles.head}>
          <p>
            <span>CourtTakes</span>
            <b>What If</b>
          </p>
          <p>
            <span>{COURTS[surface]}</span>
            <span>Best of {bestOf}</span>
          </p>
        </header>
        {(["a", "b"] as const).map((side) => {
          const rival = side === "a" ? "b" : "a";
          const name = shortName(matchup, side);
          return (
            <div key={side} className={styles.player}>
              <p>
                <b data-size={nameSize(name)}>{name}</b>
                <span>{matchup[side].era.label}</span>
              </p>
              {/* A box for each set the match could have. A new key prints the score again. */}
              <ol key={ticket ?? "blank"} aria-label={played ? `${name}’s sets` : undefined} aria-hidden={!played || undefined}>
                {sets.map((set, i) => (
                  <li key={i} style={turn(i)}>
                    {set && (
                      <span data-won={set[side] > set[rival] || undefined}>
                        {set[side]}
                        {set.tiebreak !== undefined && set[side] < set[rival] && <sup>{set.tiebreak}</sup>}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          );
        })}
      </div>
      <div className={styles.stub}>
        <p key={ticket ?? "blank"} className={styles.result} data-long={result.length > 20 || undefined} style={turn(played?.sets.length ?? 0)}>
          {result}
          <span>{played && howOften(played, bestOf, outlook)}</span>
        </p>
        <dl>
          <div>
            <dt>CourtTake AI</dt>
            <dd>{!played ? "–" : favourite ? `${stubName(matchup, favourite)} ${Math.max(chance, 100 - chance)}%` : "Too close to call"}</dd>
          </div>
          <div>
            <dt>My take</dt>
            <dd>{take ? stubName(matchup, take) : played ? "No pick" : "–"}</dd>
          </div>
        </dl>
        <p className={styles.fine}>
          <b>{ticket !== undefined && `No. ${ticketNumber(ticket)}`}</b>
          <small>Simulated match, not a real result.</small>
        </p>
      </div>
    </article>
  );
}
