import { Besley } from "next/font/google";
import type { CSSProperties } from "react";
import { Ball, Ring } from "@/components/Ball";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import type { BestOf, Side, Surface } from "@/lib/types";
import type { PlayedMatch } from "@/lib/what-if/match-math";
import { inSets, nameSize, shortName, sideName, stubName, SURFACES, ticketNumber, type Matchup } from "@/lib/what-if/matchup";
import styles from "./Ticket.module.css";

// A Clarendon, the letter that old tickets and posters were printed in.
const besley = Besley({ subsets: ["latin", "latin-ext"], variable: "--font-besley", preload: false });

const COURTS: Record<Surface, string> = { hard: "Hard", clay: "Clay", grass: "Grass" };
const LENGTHS: BestOf[] = [3, 5];
const SIDES = ["a", "b"] as const;

interface Props {
  matchup: Matchup;
  /** Missing until the fan has picked. Then the ticket gives nothing away. */
  played?: PlayedMatch;
  chance: number;
  /** The visitor's own pick, not one that came with a link. */
  picked?: Side;
  onPick: (side: Side) => void;
  onSetting: (next: { surface?: Surface; bestOf?: BestOf }) => void;
  onPlayer: (side: Side) => void;
  onEra: (side: Side, eraId: string) => void;
}

/**
 * The Vintage Match Ticket, which is the whole game: the court and the length are chosen on it, the pick is made on it
 * and the match is printed on it. All of it is in the court's colour, so another court is another ticket.
 */
export function Ticket({ matchup, played, chance, picked, onPick, onSetting, onPlayer, onEra }: Props) {
  const { surface, bestOf, ticket, take } = matchup;
  const favourite: Side | undefined = chance === 50 ? undefined : chance > 50 ? "a" : "b";
  const sets = Array.from({ length: bestOf }, (_, i) => played?.sets[i]);

  const player = (side: Side) => {
    const { player: person, era } = matchup[side];
    const rival = side === "a" ? "b" : "a";
    const name = shortName(matchup, side);
    return (
      <div key={side} className={styles.player}>
        <div className={styles.who}>
          <PlayerPhoto player={person} size={60} className={styles.photo} />
          <div>
            <button type="button" className={styles.name} data-size={nameSize(name)} onClick={() => onPlayer(side)} aria-haspopup="dialog">
              <span className="srOnly">Change player: </span>
              {name}
              <Chevron />
            </button>
            <span className={styles.era}>
              <select aria-label={`${person.name}’s years`} value={era.id} onChange={(e) => onEra(side, e.target.value)}>
                {person.eras.map((e) => (
                  <option key={e.id} value={e.id} disabled={e.id === matchup[rival].era.id}>
                    {e.label}
                  </option>
                ))}
              </select>
              <Chevron />
            </span>
          </div>
        </div>
        {/* Empty boxes until the match is played. A new key prints the score again. */}
        <ol key={ticket ?? "blank"} className={styles.sets} aria-label={played ? `${name}’s sets` : undefined} aria-hidden={!played || undefined}>
          {sets.map((set, i) => (
            <li key={i} data-won={(set && set[side] > set[rival]) || undefined} style={{ "--i": i } as CSSProperties}>
              {set && (
                <span>
                  {set[side]}
                  {set.tiebreak !== undefined && set[side] < set[rival] && <sup>{set.tiebreak}</sup>}
                </span>
              )}
            </li>
          ))}
        </ol>
        <button type="button" className={styles.pick} aria-pressed={picked === side} onClick={() => onPick(side)}>
          {picked === side ? <Ball size={24} drop /> : <Ring size={24} />}
          {picked === side ? "You picked" : "Pick"} {sideName(matchup, side)}
        </button>
      </div>
    );
  };

  return (
    <article className={`${besley.variable} ${styles.ticket}`} aria-label={played && ticket !== undefined ? `Ticket number ${ticketNumber(ticket)}` : "Your ticket"}>
      <div className={styles.main}>
        <header className={styles.head}>
          <p>
            <span>CourtTakes</span>
            <b>What If</b>
          </p>
          <div className={styles.settings}>
            <div role="group" aria-label="Court">
              {SURFACES.map((s) => (
                <button key={s} type="button" aria-pressed={s === surface} onClick={() => onSetting({ surface: s })}>
                  {COURTS[s]}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Match length">
              {LENGTHS.map((n) => (
                <button key={n} type="button" aria-pressed={n === bestOf} onClick={() => onSetting({ bestOf: n })}>
                  Best of {n}
                </button>
              ))}
            </div>
          </div>
        </header>
        <div className={styles.players}>{SIDES.map(player)}</div>
      </div>
      <div key={ticket ?? "blank"} className={styles.stub} data-played={played ? "" : undefined} style={{ "--i": played?.sets.length ?? 0 } as CSSProperties}>
        <p className={styles.result}>{played ? `${sideName(matchup, played.winner)} ${inSets(played.sets.length)}` : "Who wins?"}</p>
        {played ? (
          <dl>
            <div>
              <dt>CourtTake</dt>
              <dd>{favourite ? `${stubName(matchup, favourite)} ${Math.max(chance, 100 - chance)}%` : "Too close to call"}</dd>
            </div>
            <div>
              <dt>My take</dt>
              <dd>{take ? stubName(matchup, take) : "No pick"}</dd>
            </div>
          </dl>
        ) : (
          <p className={styles.hint}>Pick a side and the match gets played.</p>
        )}
        <p className={styles.fine}>
          {ticket !== undefined && <b>No. {ticketNumber(ticket)}</b>}
          <small>Simulated match, not a real result.</small>
        </p>
      </div>
    </article>
  );
}

function Chevron() {
  return (
    <svg className={styles.chevron} aria-hidden="true" viewBox="0 0 16 10">
      <path d="m2 2 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.4" />
    </svg>
  );
}
