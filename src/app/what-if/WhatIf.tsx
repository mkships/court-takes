"use client";

import { useMemo, useState } from "react";
import { Ball } from "@/components/Ball";
import { ChanceBar } from "@/components/ChanceBar";
import { PhotoCredit } from "@/components/PhotoCredit";
import { PhotoPair } from "@/components/PlayerPhoto";
import { splitName } from "@/lib/format";
import type { Side, Surface, Tour } from "@/lib/types";
import {
  inSets,
  otherEra,
  outlookFor,
  percentFor,
  playedFor,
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
  /** False for a pick that came with the link, so its ball doesn't drop. */
  const [dropped, setDropped] = useState(false);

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

  function back(side: Side) {
    setDropped(true);
    show({ ...matchup, take: take === side ? undefined : side });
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

  const heading = (side: Side) => {
    const { player, era } = matchup[side];
    const [first, last] = splitName(player);
    return (
      <div className={styles.name} data-side={side}>
        <button type="button" onClick={() => setPicking(side)} aria-haspopup="dialog">
          <span className="srOnly">Change player: </span>
          <span className={styles.first}>{first}</span>{" "}
          <span className={styles.last}>
            {last}
            <Chevron />
          </span>
        </button>
        <span className={styles.era}>
          <select aria-label={`${player.name}’s years`} value={era.id} onChange={(e) => chooseEra(side, e.target.value)}>
            {player.eras.map((e) => (
              <option key={e.id} value={e.id} disabled={e.id === matchup[flip(side)].era.id}>
                {e.label}
              </option>
            ))}
          </select>
          <Chevron />
        </span>
      </div>
    );
  };

  const odds = (side: Side) => (
    <span className={styles.chance} data-side={side} data-favourite={percent[side] >= 50 || undefined}>
      {percent[side]}%
    </span>
  );

  const agreement = take && favourite ? (take === favourite ? "You and the model agree." : "You’re against the model.") : "";
  const people = a.player.id === b.player.id ? [a.player] : [a.player, b.player];

  return (
    <div data-surface={surface}>
      <div className={`wrap ${styles.page}`}>
        <div className={styles.top}>
          <h1>What if they played?</h1>
          <div className={styles.try}>
            <span>Try</span>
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

        <section className={styles.matchup}>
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
                  <i data-surface={s} aria-hidden="true" />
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

          <PhotoPair players={[a.player, b.player]} />
          <div className={styles.versus}>
            {heading("a")}
            {odds("a")}
            {odds("b")}
            {heading("b")}
          </div>
          <ChanceBar a={chance} />
          <p className={styles.why}>
            Model’s Take: {favourite ? `${name(favourite)}, most likely ${inSets(likely.a + likely.b)}.` : "too close to call."}
          </p>
          <div className={styles.buttons}>
            {(["a", "b"] as const).map((side) => (
              <button key={side} type="button" aria-pressed={take === side} onClick={() => back(side)}>
                {take === side && <Ball size={20} drop={dropped} />}
                <span>
                  {take === side ? "You picked" : "Pick"} {name(side)}
                </span>
              </button>
            ))}
          </div>
          <p className={styles.agree} aria-live="polite">
            {agreement}
          </p>
          <PhotoCredit players={people} />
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
