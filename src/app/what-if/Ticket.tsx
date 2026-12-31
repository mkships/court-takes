import type { CSSProperties } from "react";
import { Besley } from "next/font/google";
import type { Side } from "@/lib/types";
import type { PlayedMatch } from "@/lib/what-if/match-math";
import { inSets, nameSize, shortName, sideName, stubName, ticketNumber, type Matchup } from "@/lib/what-if/matchup";
import styles from "./Ticket.module.css";

// A Clarendon, the letter that old tickets and posters were printed in.
const besley = Besley({ subsets: ["latin", "latin-ext"], variable: "--font-besley", preload: false });

const COURTS = { hard: "Hard court", clay: "Clay court", grass: "Grass court" };
const LENGTHS = { 3: "Best of three", 5: "Best of five" };

/** Each set is printed a moment after the one before, and `--i` is its place in that queue. */
const turn = (i: number) => ({ "--i": i }) as CSSProperties;

/**
 * The Vintage Match Ticket: one simulated match, CourtTake's chance and the fan's pick.
 * Without `played` it is a ticket that waits for a pick, and it gives nothing away.
 */
export function Ticket({ matchup, played, chance }: { matchup: Matchup; played?: PlayedMatch; chance: number }) {
  const { surface, bestOf, ticket, take } = matchup;
  const favourite: Side | undefined = chance === 50 ? undefined : chance > 50 ? "a" : "b";
  const percent = chance > 50 ? chance : 100 - chance;
  const label = played && ticket !== undefined ? `Ticket number ${ticketNumber(ticket)}` : "A ticket for a match that is still to play";

  return (
    <article className={`${besley.variable} ${styles.ticket}`} data-played={played ? "" : undefined} aria-label={label}>
      <header className={styles.band}>
        <div>
          <span className={styles.brand}>CourtTakes</span>
          <span className={styles.title}>What If</span>
        </div>
        <p>
          <span>{COURTS[surface]}</span>
          <span>{LENGTHS[bestOf]}</span>
        </p>
      </header>
      {/* A new key prints the score again. */}
      <div key={ticket ?? "blank"} className={styles.print}>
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
                  {played?.sets.map((set, i) => (
                    <span key={i} style={turn(i)} data-won={set[side] > set[rival] || undefined}>
                      {set[side]}
                      {set.tiebreak !== undefined && set[side] < set[rival] && <sup>{set.tiebreak}</sup>}
                    </span>
                  ))}
                </span>
              </div>
            </div>
          );
        })}
        <p className={styles.result} style={turn(played?.sets.length ?? 0)}>
          {played ? `${sideName(matchup, played.winner)} ${inSets(played.sets.length)}` : "Who wins?"}
        </p>
      </div>
      <div className={styles.stub}>
        <dl>
          <div>
            <dt>CourtTake</dt>
            <dd>{!played ? "After your pick" : favourite ? `${stubName(matchup, favourite)} ${percent}%` : "Too close to call"}</dd>
          </div>
          <div>
            <dt>My take</dt>
            <dd>{take ? stubName(matchup, take) : played ? "No pick" : "Still to pick"}</dd>
          </div>
        </dl>
        <p className={styles.foot}>
          {played && ticket !== undefined && <b>No. {ticketNumber(ticket)}</b>}
          <small>Simulated match, not a real result.</small>
        </p>
      </div>
    </article>
  );
}
