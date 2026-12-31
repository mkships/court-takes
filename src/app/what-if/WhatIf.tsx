"use client";

import { useMemo, useRef, useState, type CSSProperties } from "react";
import { Ball, Ring } from "@/components/Ball";
import button from "@/components/Button.module.css";
import { Icon } from "@/components/Icon";
import { Mark } from "@/components/Mark";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import { Choice, SubHeader } from "@/components/SubHeader";
import { splitName } from "@/lib/format";
import type { BestOf, Side, Surface, Tour } from "@/lib/types";
import {
  drawTicket,
  inSets,
  otherEra,
  outlookFor,
  percentFor,
  playedFor,
  sideName,
  SURFACES,
  toQuery,
  type EraPlayer,
  type Matchup,
} from "@/lib/what-if/matchup";
import { PlayerPicker } from "./PlayerPicker";
import { Ticket } from "./Ticket";
import styles from "./WhatIf.module.css";

const SURFACE_NAMES: Record<Surface, string> = { hard: "Hard", clay: "Clay", grass: "Grass" };
const TOURS: { value: Tour; label: string }[] = [
  { value: "ATP", label: "ATP" },
  { value: "WTA", label: "WTA" },
];
const SIDES = ["a", "b"] as const;
const LENGTHS = [3, 5] as const;
const flip = (side: Side): Side => (side === "a" ? "b" : "a");

const longDate = (day: string) => new Date(day).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** The fan's calls and CourtTake's on this visit. A coin flip gives CourtTake no call. */
interface Score {
  played: number;
  right: number;
  ours: number;
}

/**
 * A game: the fan sets up a match and calls the winner, and only then is it played. Nothing about the result or the
 * chances is shown before the pick, because knowing them leaves nothing to call. A link to a ticket opens it as played.
 */
export function WhatIf({ start, tries, asOf }: { start: Matchup; tries: Matchup[]; asOf?: string }) {
  const [matchup, setMatchup] = useState(start);
  const [score, setScore] = useState<Score>({ played: 0, right: 0, ours: 0 });
  const [picking, setPicking] = useState<Side>();
  const [shared, setShared] = useState("");
  /** False for a ticket that came with the link: its pick was someone else's, so it stays on the ticket and off the buttons. */
  const [mine, setMine] = useState(false);
  const side = useRef<HTMLElement>(null);

  const { a, b, surface, bestOf, ticket, take } = matchup;
  const tour = a.player.tour;
  const chance = useMemo(() => percentFor({ a, b, surface, bestOf }), [a, b, surface, bestOf]);
  const outlook = useMemo(() => outlookFor({ a, b, surface, bestOf }), [a, b, surface, bestOf]);
  const played = useMemo(() => (ticket === undefined ? undefined : playedFor({ a, b, surface, bestOf, ticket })), [a, b, surface, bestOf, ticket]);

  const percent = { a: chance, b: 100 - chance };
  const favourite: Side | undefined = chance === 50 ? undefined : chance > 50 ? "a" : "b";
  const name = (of: Side) => sideName(matchup, of);

  /** Keeps the address in step, so copying it always shares this very ticket. */
  function show(next: Matchup) {
    setMatchup(next);
    setShared("");
    window.history.replaceState(null, "", `/what-if?${toQuery(next)}`);
  }

  /** Other players make another match, which waits for a new pick. */
  function change(next: Partial<Matchup>) {
    show({ ...matchup, ...next, ticket: undefined, take: undefined });
  }

  /** Draws a ticket, which plays the match. `pick` is the fan's side. */
  function play(pick: Side | undefined, next: Partial<Matchup> = {}) {
    const drawn = { ...matchup, ...next, take: pick, ticket: drawTicket(ticket) };
    if (pick) {
      const { winner } = playedFor(drawn);
      const odds = percentFor(drawn);
      const ours: Side | undefined = odds === 50 ? undefined : odds > 50 ? "a" : "b";
      setScore((s) => ({ played: s.played + 1, right: s.right + Number(winner === pick), ours: s.ours + Number(winner === ours) }));
    }
    setMine(true);
    show(drawn);
    // On a phone the ticket is below the buttons.
    const box = side.current?.getBoundingClientRect();
    if (box && box.top > window.innerHeight * 0.45) side.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /** The court and the length belong to the same argument: once it is played, a change plays it again there. */
  function setting(next: { surface?: Surface; bestOf?: BestOf }) {
    if (played) play(mine ? take : undefined, next);
    else show({ ...matchup, ...next });
  }

  function choosePlayer(of: Side, player: EraPlayer) {
    const rival = matchup[flip(of)];
    let pick = { player, era: player.eras[0] };
    if (pick.era.id === rival.era.id) {
      const era = otherEra(pick);
      if (!era) return;
      pick = { player, era };
    }
    change({ [of]: pick });
  }

  function chooseEra(of: Side, eraId: string) {
    const pick = matchup[of];
    const era = pick.player.eras.find((e) => e.id === eraId);
    if (era) change({ [of]: { ...pick, era } });
  }

  function chooseTour(next: Tour) {
    const example = tries.find((t) => t.a.player.tour === next);
    if (next !== tour && example) change({ ...example, surface });
  }

  async function share() {
    const url = `${window.location.origin}/what-if?${toQuery(matchup)}`;
    try {
      if (navigator.share) await navigator.share({ title: `What if ${name("a")} played ${name("b")}?`, url });
      else {
        await navigator.clipboard.writeText(url);
        setShared("Link copied. Anyone who opens it sees this ticket.");
      }
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (!(error instanceof DOMException && error.name === "AbortError")) setShared("Couldn’t share it. Copy the address of this page instead.");
    }
  }

  const likely = outlook.setScores.reduce((best, s) => (s.chance > best.chance ? s : best));
  const whole = (n: number) => `${Math.round(n * 100)}%`;

  const player = (of: Side) => {
    const { player: person, era } = matchup[of];
    const [first, last] = splitName(person);
    return (
      <div key={of} className={styles.player}>
        <PlayerPhoto player={person} size={56} />
        <div className={styles.name}>
          <button type="button" onClick={() => setPicking(of)} aria-haspopup="dialog">
            <span className="srOnly">Change player: </span>
            <span className={styles.first}>{first}</span>{" "}
            <span className={styles.last}>
              {last}
              <Chevron />
            </span>
          </button>
          <span className={styles.era}>
            <select aria-label={`${person.name}’s years`} value={era.id} onChange={(e) => chooseEra(of, e.target.value)}>
              {person.eras.map((e) => (
                <option key={e.id} value={e.id} disabled={e.id === matchup[flip(of)].era.id}>
                  {e.label}
                </option>
              ))}
            </select>
            <Chevron />
          </span>
        </div>
      </div>
    );
  };

  const ours = favourite ? `${name(favourite)} at ${percent[favourite]}%` : "";
  /** What the pick came to, once the last set is on the ticket. */
  const verdict = !played
    ? { title: "Your ticket", line: "It prints when you call the winner." }
    : !take || !mine
      ? { title: `${name(played.winner)} ${inSets(played.sets.length)}`, line: favourite ? `CourtTake had ${ours}.` : "CourtTake had it as a coin flip." }
      : {
          mark: played.winner === take ? ("right" as const) : ("wrong" as const),
          title: played.winner === take ? "You called it" : "Not this time",
          hot: favourite !== undefined && take !== favourite,
          line: !favourite ? "CourtTake had it as a coin flip." : take === favourite ? `CourtTake agreed, with ${ours}.` : `Hot Take. CourtTake had ${ours}.`,
        };

  return (
    <div data-surface={surface}>
      <SubHeader>
        <Choice label="Tour" options={TOURS} value={tour} onChange={chooseTour} />
        <span data-extra>Any two players, from any year</span>
      </SubHeader>
      <div className={`wrap ${styles.page}`}>
        <div className={styles.top}>
          <h1>What if they played?</h1>
          <p className={styles.lead}>Set up a match that never happened, call the winner, and it gets played.</p>
          <div className={styles.try}>
            <span>Try</span>
            <ul>
              {tries.map((t) => {
                const current = t.a.era.id === a.era.id && t.b.era.id === b.era.id && t.surface === surface && t.bestOf === bestOf;
                return (
                  <li key={toQuery(t)}>
                    <button type="button" aria-current={current || undefined} onClick={() => change(t)}>
                      <Icon name={t.surface} size={18} />
                      <span>
                        {sideName(t, "a")} v {sideName(t, "b")}
                        <span className="srOnly"> on {t.surface}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <section className={styles.game} aria-label="The match">
          <div className={styles.players}>{SIDES.map(player)}</div>
          <div className={styles.settings}>
            <div role="group" aria-label="Court" className={styles.segments}>
              {SURFACES.map((s) => (
                <button key={s} type="button" aria-pressed={s === surface} onClick={() => setting({ surface: s })}>
                  <Icon name={s} size={18} />
                  {SURFACE_NAMES[s]}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Match length" className={styles.segments}>
              {LENGTHS.map((n) => (
                <button key={n} type="button" aria-pressed={n === bestOf} onClick={() => setting({ bestOf: n })}>
                  Best of {n}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.call}>
            <div className={styles.ask}>
              <h2>Who wins?</h2>
              <span>{played ? "CourtTake’s chance" : "Your pick plays the match"}</span>
            </div>
            <div className={styles.picks}>
              {SIDES.map((of) => {
                const picked = mine && take === of;
                return (
                  <button key={of} type="button" aria-pressed={picked} onClick={() => play(of)}>
                    {picked ? <Ball size={22} drop /> : <Ring size={22} />}
                    <span>
                      <span className="srOnly">{picked ? "You picked " : "Pick "}</span>
                      {name(of)}
                    </span>
                    {played && (
                      <b>
                        {percent[of]}%<span className="srOnly"> chance, says CourtTake</span>
                      </b>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <aside ref={side} className={styles.side} aria-label="Your ticket">
          <div key={ticket ?? "blank"} className={styles.verdict} data-played={played ? "" : undefined} style={{ "--i": played?.sets.length ?? 0 } as CSSProperties} role="status">
            <h2>
              {verdict.mark && <Mark result={verdict.mark} size={22} />}
              {verdict.title}
            </h2>
            <p>
              {verdict.hot && <Icon name="hotTake" size={18} />}
              {verdict.line}
            </p>
          </div>
          <Ticket matchup={matchup} played={played} chance={chance} />
          {played && (
            <>
              <div className={styles.actions}>
                <button type="button" className={button.main} onClick={() => play(mine ? take : undefined)}>
                  Play it again
                </button>
                <button type="button" className={button.quiet} onClick={share}>
                  Share this ticket
                </button>
              </div>
              <p className={styles.note} role="status">
                {shared ||
                  (score.played
                    ? `You’ve called ${score.right} of ${score.played}. CourtTake has called ${score.ours}.`
                    : "Each ticket is one simulated match. Play it again and it can go another way.")}
              </p>
            </>
          )}
        </aside>

        <div className={styles.more}>
          {played && (
            <>
              <section>
                <h2>How it usually goes</h2>
                <p className={styles.note}>
                  {whole(outlook.decidingSet)} go to a deciding set, and {whole(outlook.anyTiebreak)}{" "}
                  have a tiebreak.
                </p>
                <ol className={styles.bars}>
                  {outlook.setScores.map((s) => {
                    const winner: Side = s.a > s.b ? "a" : "b";
                    return (
                      <li key={`${s.a}-${s.b}`} data-favourite={percent[winner] >= 50 || undefined} data-first={(winner === "b" && s.a === (bestOf - 1) / 2) || undefined} data-likely={s === likely || undefined}>
                        <span className={styles.column}>
                          <span>{whole(s.chance)}</span>
                          <span className={styles.bar} style={{ height: `${Math.round((s.chance / likely.chance) * 82)}%` }} />
                        </span>
                        <span>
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

              <section>
                <h2>On every surface</h2>
                <table className={styles.table}>
                  <caption>Chance that {name("a")} wins</caption>
                  <thead>
                    <tr>
                      <th scope="col">Surface</th>
                      <th scope="col">Best of 3</th>
                      <th scope="col">Best of 5</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SURFACES.map((s) => (
                      <tr key={s}>
                        <th scope="row">
                          <i data-surface={s} aria-hidden="true" />
                          {SURFACE_NAMES[s]}
                        </th>
                        {([3, 5] as const).map((n) => (
                          <td key={n} data-current={(s === surface && n === bestOf) || undefined}>
                            {percentFor({ a, b, surface: s, bestOf: n })}%
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </>
          )}

          <section className={styles.how}>
            <h2>How different years are compared</h2>
            <p>
              “Peak” is a player’s best 52 weeks. The model measures how far each player stood above the rivals of their own time, so it can’t tell you what a
              champion of the 1970s would do with a modern racket. That part is for you to argue about.
            </p>
            {asOf && <p>“Now” counts results up to the week of {longDate(asOf)}.</p>}
          </section>
        </div>
      </div>

      {picking && (
        <PlayerPicker
          tour={tour}
          onClose={() => setPicking(undefined)}
          onPick={(player) => {
            choosePlayer(picking, player);
            setPicking(undefined);
          }}
        />
      )}
    </div>
  );
}

function Chevron() {
  return (
    <svg className={styles.chevron} aria-hidden="true" viewBox="0 0 16 10">
      <path d="m2 2 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.4" />
    </svg>
  );
}
