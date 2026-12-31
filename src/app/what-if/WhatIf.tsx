"use client";

import { useMemo, useState } from "react";
import type { Side, Surface, Tour } from "@/lib/types";
import {
  inSets,
  nameSize,
  otherEra,
  outlookFor,
  percentFor,
  playedFor,
  shortName,
  sideName,
  SURFACES,
  TICKETS,
  toQuery,
  type EraPlayer,
  type Matchup,
} from "@/lib/what-if/matchup";
import { PlayerPicker } from "./PlayerPicker";
import { Ticket } from "./Ticket";
import styles from "./WhatIf.module.css";

const SURFACE_NAMES: Record<Surface, string> = { hard: "Hard", clay: "Clay", grass: "Grass" };
const flip = (side: Side): Side => (side === "a" ? "b" : "a");

const longDate = (day: string) => new Date(day).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** How the tickets played so far for one matchup went. */
type Tally = Record<Side, number>;

export function WhatIf({ start, tries, asOf }: { start: Matchup; tries: Matchup[]; asOf?: string }) {
  const [matchup, setMatchup] = useState(start);
  const [tally, setTally] = useState<Tally>();
  const [picking, setPicking] = useState<Side>();
  const [shared, setShared] = useState("");

  const { a, b, surface, bestOf, ticket, take } = matchup;
  const tour = a.player.tour;
  const chance = useMemo(() => percentFor({ a, b, surface, bestOf }), [a, b, surface, bestOf]);
  const outlook = useMemo(() => outlookFor({ a, b, surface, bestOf }), [a, b, surface, bestOf]);
  const played = useMemo(() => playedFor({ a, b, surface, bestOf, ticket }), [a, b, surface, bestOf, ticket]);

  const percent = { a: chance, b: 100 - chance };
  const favourite: Side | undefined = chance === 50 ? undefined : chance > 50 ? "a" : "b";
  const name = (side: Side) => sideName(matchup, side);

  /** Keeps the address in step, so copying it always shares this very ticket. */
  function show(next: Matchup) {
    setMatchup(next);
    setShared("");
    window.history.replaceState(null, "", `/what-if?${toQuery(next)}`);
  }

  function change(next: Partial<Matchup>) {
    setTally(undefined);
    show({ ...matchup, ...next });
  }

  function choosePlayer(side: Side, player: EraPlayer) {
    const rival = matchup[flip(side)];
    let pick = { player, era: player.eras[0] };
    if (pick.era.id === rival.era.id) {
      const era = otherEra(pick);
      if (!era) return;
      pick = { player, era };
    }
    change({ [side]: pick, take: undefined });
  }

  function chooseEra(side: Side, eraId: string) {
    const pick = matchup[side];
    const era = pick.player.eras.find((e) => e.id === eraId);
    if (era) change({ [side]: { ...pick, era } });
  }

  function chooseTour(next: Tour) {
    const example = tries.find((t) => t.a.player.tour === next);
    if (next !== tour && example) change({ ...example, surface, take: undefined });
  }

  function playAgain() {
    const next = { ...matchup, ticket: (ticket + 1 + Math.floor(Math.random() * (TICKETS - 1))) % TICKETS };
    const counted = tally ?? { a: 0, b: 0, [played.winner]: 1 };
    const { winner } = playedFor(next);
    setTally({ ...counted, [winner]: counted[winner] + 1 });
    show(next);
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
  const likelyWinner: Side = likely.a > likely.b ? "a" : "b";
  const whole = (n: number) => `${Math.round(n * 100)}%`;

  const half = (side: Side) => {
    const { player, era } = matchup[side];
    const short = shortName(matchup, side);
    const mine = take === side;
    return (
      <div className={`${styles.half} ${styles[side]}`} data-mine={mine || undefined}>
        <span className={styles.lines} aria-hidden="true" />
        <div className={styles.who}>
          <button type="button" className={`figures ${styles.name}`} data-size={nameSize(short)} onClick={() => setPicking(side)} aria-haspopup="dialog">
            <span className="srOnly">Change player: </span>
            <span>{short}</span>
            <Chevron />
          </button>
          <span className={styles.era}>
            <select aria-label={`${short}’s years`} value={era.id} onChange={(e) => chooseEra(side, e.target.value)}>
              {player.eras.map((e) => (
                <option key={e.id} value={e.id} disabled={e.id === matchup[flip(side)].era.id}>
                  {e.label}
                </option>
              ))}
            </select>
            <Chevron />
          </span>
        </div>
        <div className={styles.odds}>
          <span className={`figures ${styles.percent}`}>{percent[side]}%</span>
          <button type="button" className={styles.back} aria-pressed={mine} onClick={() => show({ ...matchup, take: mine ? undefined : side })}>
            {mine && <Ball />}
            {mine ? "My take" : `Back ${short.length > 14 ? "this player" : short}`}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div data-surface={surface}>
      <div className={styles.try}>
        <div className={`wrap ${styles.tryRow}`}>
          <strong>Try one</strong>
          {tries.map((t) => {
            const current = t.a.era.id === a.era.id && t.b.era.id === b.era.id && t.surface === surface;
            return (
              <button key={toQuery(t)} type="button" aria-current={current || undefined} onClick={() => change({ ...t, take: undefined })}>
                {sideName(t, "a")} v {sideName(t, "b")} on {t.surface}
              </button>
            );
          })}
        </div>
      </div>

      <div className={`wrap ${styles.page}`}>
        <section className={styles.matchup}>
          <h1>What if they played?</h1>
          <div className={styles.settings}>
            <div role="group" aria-label="Tour">
              {(["ATP", "WTA"] as const).map((t) => (
                <button key={t} type="button" aria-pressed={t === tour} onClick={() => chooseTour(t)}>
                  {t}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Surface">
              {SURFACES.map((s) => (
                <button key={s} type="button" aria-pressed={s === surface} onClick={() => change({ surface: s })}>
                  <svg data-surface={s} aria-hidden="true" width="22" height="16" viewBox="0 0 22 16" fill="none" stroke="#fff">
                    <rect x=".75" y=".75" width="20.5" height="14.5" fill="var(--court)" strokeWidth="1.5" />
                    <path d="M11 0v16M5 8h12" strokeWidth="1.2" />
                  </svg>
                  {SURFACE_NAMES[s]}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Match length">
              {([3, 5] as const).map((n) => (
                <button key={n} type="button" aria-pressed={n === bestOf} onClick={() => change({ bestOf: n })}>
                  Best of {n}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.court}>
            <div className={styles.halves}>
              {half("a")}
              <span className={styles.net} aria-hidden="true" />
              {half("b")}
            </div>
            <div className={styles.under}>
              <span>Model’s Take: {favourite ? `${name(favourite)}, ${percent[favourite]}%.` : "too close to call."}</span>
              <strong>
                {!take ? "Back a player to put your take on the ticket." : favourite && take !== favourite ? "You’re against the model." : "You and the model agree."}
              </strong>
            </div>
          </div>
        </section>

        <aside className={styles.side} aria-label="Your ticket">
          <Ticket matchup={matchup} played={played} chance={chance} />
          <div className={styles.actions}>
            <button type="button" className={styles.again} onClick={playAgain}>
              Play it again
            </button>
            <button type="button" className={styles.share} onClick={share}>
              Share this ticket
            </button>
          </div>
          <p className={styles.note} role="status">
            {shared ||
              (tally
                ? `Played ${tally.a + tally.b} times: ${name("a")} ${tally.a}, ${name("b")} ${tally.b}.`
                : "Each ticket is one simulated match. The same number always shows the same score.")}
          </p>
        </aside>

        <div className={styles.more}>
          <section>
            <h2>How it usually goes</h2>
            <p className={styles.note}>
              Most likely: {name(likelyWinner)} {inSets(likely.a + likely.b)}. {whole(outlook.decidingSet)} go to a deciding set, and {whole(outlook.anyTiebreak)}{" "}
              have a tiebreak.
            </p>
            <ol className={styles.bars}>
              {outlook.setScores.map((s) => {
                const winner: Side = s.a > s.b ? "a" : "b";
                return (
                  <li key={`${s.a}-${s.b}`} data-side={winner} data-first={(winner === "b" && s.a === (bestOf - 1) / 2) || undefined} data-likely={s === likely || undefined}>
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
                    <th scope="row">{SURFACE_NAMES[s]}</th>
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

          <section className={styles.how}>
            <h2>How different years are compared</h2>
            <p>
              “Peak” is a player’s best 52 weeks. The model measures how far each player stood above the rivals of their own time, so it can’t tell you what a
              champion of the 1970s would do with a modern racket. That part is for you to argue about.
            </p>
            <p>
              {asOf && <>“Now” counts results up to the week of {longDate(asOf)}. </>}
              Ratings are calculated from the match results compiled by{" "}
              <a href="https://github.com/JeffSackmann">Jeff Sackmann of Tennis Abstract</a>, shared under{" "}
              <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a>.
            </p>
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

function Ball() {
  return (
    <svg className={styles.ball} aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="var(--on-lime)">
      <circle cx="12" cy="12" r="10.6" fill="var(--lime)" strokeWidth="1.6" />
      <path d="M5 4.4c4.2 4 4.2 11.2 0 15.2M19 4.4c-4.2 4-4.2 11.2 0 15.2" fill="none" strokeWidth="1.5" />
    </svg>
  );
}
