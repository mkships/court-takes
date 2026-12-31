import { Besley } from "next/font/google";
import type { Side } from "@/lib/types";
import type { PlayedMatch } from "@/lib/what-if/match-math";
import { inSets, nameSize, shortName, sideName, ticketNumber, type Matchup } from "@/lib/what-if/matchup";
import styles from "./Ticket.module.css";

// A Clarendon, the letter that old tickets and posters were printed in.
const besley = Besley({ subsets: ["latin", "latin-ext"], variable: "--font-besley", preload: false });

const PLACES = { hard: "On hard court", clay: "On clay", grass: "On grass" };

/** The Vintage Match Ticket: one simulated match, the Model's Take and the fan's. */
export function Ticket({ matchup, played, chance }: { matchup: Matchup; played: PlayedMatch; chance: number }) {
  const { surface, ticket, take } = matchup;
  const favourite: Side | undefined = chance === 50 ? undefined : chance > 50 ? "a" : "b";
  const percent = chance > 50 ? chance : 100 - chance;

  return (
    <article className={`${besley.variable} ${styles.ticket}`} aria-label={`Ticket number ${ticketNumber(ticket)}`}>
      <div className={styles.frame}>
        <div className={styles.head}>
          <span>What If</span>
          <span>{PLACES[surface]}</span>
        </div>
        {/* A new key prints the score again. */}
        <div key={ticket} className={styles.print}>
          {(["a", "b"] as const).map((side) => {
            const { era } = matchup[side];
            const name = shortName(matchup, side);
            const rival = side === "a" ? "b" : "a";
            return (
              <div key={side} className={styles.player}>
                <div className={styles.name} data-size={nameSize(name)}>
                  {name}
                </div>
                <div className={styles.line}>
                  <span>{era.label}</span>
                  <span className={styles.sets}>
                    {played.sets.map((set, i) => (
                      <span key={i} data-won={set[side] > set[rival] || undefined}>
                        {set[side]}
                        {set.tiebreak !== undefined && set[side] < set[rival] && <sup>{set.tiebreak}</sup>}
                      </span>
                    ))}
                  </span>
                </div>
              </div>
            );
          })}
          <p className={styles.result}>
            {sideName(matchup, played.winner)} {inSets(played.sets.length)}
          </p>
        </div>
      </div>
      <div className={styles.stub}>
        <dl>
          <dt>Model’s Take</dt>
          <dd>{favourite ? `${sideName(matchup, favourite)} ${percent}%` : "Too close to call"}</dd>
          <dt>My take</dt>
          <dd>{take ? sideName(matchup, take) : "Undecided"}</dd>
        </dl>
        <div className={styles.foot}>
          <span>Admits one argument</span>
          <span>No. {ticketNumber(ticket)}</span>
        </div>
        <small>Simulated match, not a real result</small>
      </div>
    </article>
  );
}
