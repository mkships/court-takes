"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Ball, Ring } from "@/components/Ball";
import button from "@/components/Button.module.css";
import { ChanceBar } from "@/components/ChanceBar";
import { Flag } from "@/components/Flag";
import { Icon } from "@/components/Icon";
import { Mark } from "@/components/Mark";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import { Choice, SubHeader } from "@/components/SubHeader";
import type { BestOf, Side, Surface, Tour } from "@/lib/types";
import { saveCall } from "@/lib/what-if/actions";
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
import type { Facts } from "@/lib/what-if/why";
import { Career } from "./Career";
import { Explained } from "./Explained";
import { PlayerCard } from "./PlayerCard";
import { PlayerPicker } from "./PlayerPicker";
import { Ticket } from "./Ticket";
import styles from "./WhatIf.module.css";

const SURFACE_NAMES: Record<Surface, string> = { hard: "Hard", clay: "Clay", grass: "Grass" };
const TOURS: { value: Tour; label: string }[] = [
  { value: "ATP", label: "ATP" },
  { value: "WTA", label: "WTA" },
];
/** Matches to start from, or a search for each side. */
type Mode = "dream" | "any";
const MODES: { value: Mode; label: string }[] = [
  { value: "dream", label: "Dream matches" },
  { value: "any", label: "Any two players" },
];
const SIDES = ["a", "b"] as const;
const LENGTHS: BestOf[] = [3, 5];
/** Where the ticket is under the match instead of beside it. */
const STACKED = "(max-width: 1040px)";
const flip = (side: Side): Side => (side === "a" ? "b" : "a");

/** One question: who wins between these two on this court. The length doesn't make it another. */
const question = ({ a, b, surface }: Matchup) => [a.era.id, b.era.id].sort().join() + surface;

const longDate = (day: string) => new Date(day).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** The fan's calls and CourtTake AI's on this visit. A coin flip gives CourtTake AI no call. */
interface Score {
  played: number;
  right: number;
  ours: number;
}

/**
 * A game: everything about the match is blank until the fan calls the winner, and then all of it shows at once: the
 * score, the chances and what explains them. The pick then stays as it is until "Simulate again", which makes the page
 * blank for a new call. A link to a ticket opens it as played.
 */
export function WhatIf({ start, tries, asOf, startFacts }: { start: Matchup; tries: Matchup[]; asOf?: string; startFacts: Facts | null }) {
  const [matchup, setMatchup] = useState(start);
  const [score, setScore] = useState<Score>({ played: 0, right: 0, ours: 0 });
  const [picking, setPicking] = useState<Side>();
  const [shared, setShared] = useState("");
  /** False for a ticket that came with the link: its pick was someone else's, so it stays on the ticket and off the buttons. */
  const [mine, setMine] = useState(false);
  const [mode, setMode] = useState<Mode>(tries.some((t) => t.a.era.id === start.a.era.id && t.b.era.id === start.b.era.id) ? "dream" : "any");
  const picks = useRef<HTMLDivElement>(null);
  const outcome = useRef<HTMLDivElement>(null);
  /** Matches whose chances this visit has shown. A call on one of them is no longer the fan's own view, so it isn't saved. */
  const shown = useRef(new Set(start.ticket === undefined ? [] : [question(start)]));

  const { a, b, surface, bestOf, ticket, take } = matchup;
  const facts = useFacts(a.player.id, b.player.id, { pair: `a=${start.a.player.id}&b=${start.b.player.id}`, facts: startFacts });
  const tour = a.player.tour;
  const chance = useMemo(() => percentFor({ a, b, surface, bestOf }), [a, b, surface, bestOf]);
  const outlook = useMemo(() => outlookFor({ a, b, surface, bestOf }), [a, b, surface, bestOf]);
  const played = useMemo(() => (ticket === undefined ? undefined : playedFor({ a, b, surface, bestOf, ticket })), [a, b, surface, bestOf, ticket]);

  const percent = { a: chance, b: 100 - chance };
  const favourite: Side | undefined = chance === 50 ? undefined : chance > 50 ? "a" : "b";
  /** A call stands: the other side opens again only with a new match. */
  const locked = Boolean(played && mine && take);
  const name = (of: Side) => sideName(matchup, of);

  /** Keeps the address in step, so copying it always shares this very ticket. */
  function show(next: Matchup) {
    if (next.ticket !== undefined) shown.current.add(question(next));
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
    // Where the ticket is under the match, the chances and the score are below the screen.
    if (window.matchMedia(STACKED).matches) outcome.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /** The fan's call, which plays the match. */
  function call(side: Side) {
    // Nothing waits for it, and a call that can't be saved changes nothing for the fan.
    if (!shown.current.has(question(matchup))) void saveCall({ a: a.era.id, b: b.era.id, surface, bestOf, take: side }).catch(() => undefined);
    play(side);
  }

  /** The same match, waiting for a new call. */
  function again() {
    change({});
    setMine(false);
    picks.current?.focus({ preventScroll: true });
    if (window.matchMedia(STACKED).matches) picks.current?.scrollIntoView({ behavior: "smooth", block: "center" });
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

  function chooseTour(next: Tour) {
    const example = tries.find((t) => t.a.player.tour === next);
    if (next !== tour && example) change({ a: example.a, b: example.b, bestOf: example.bestOf });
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

  const ours = favourite ? `${name(favourite)} at ${percent[favourite]}%` : "";
  const verdict = !played
    ? { title: "Who wins?", line: "Pick a player and the match gets played." }
    : !take || !mine
      ? { title: `${name(played.winner)} ${inSets(played.sets.length)}`, line: favourite ? `CourtTake AI had ${ours}.` : "CourtTake AI had it as a coin flip." }
      : {
          mark: played.winner === take ? ("right" as const) : ("wrong" as const),
          title: played.winner === take ? "You called it" : "Not this time",
          hot: favourite !== undefined && take !== favourite,
          line: !favourite ? "CourtTake AI had it as a coin flip." : take === favourite ? `CourtTake AI agreed, with ${ours}.` : `Hot Take. CourtTake AI had ${ours}.`,
        };

  return (
    <div data-surface={surface}>
      <SubHeader>
        <Choice label="Tour" options={TOURS} value={tour} onChange={chooseTour} />
        <Choice label="Players" options={MODES} value={mode} onChange={setMode} />
      </SubHeader>
      <div className={`wrap ${styles.page}`}>
        <div className={styles.top}>
          <h1>What if they played?</h1>
          {mode === "dream" && (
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
          )}
          {/* Always there, so the faces are loaded by the time the tab opens. */}
          <div hidden={mode === "dream"} className={styles.sides} role="group" aria-label="The two players">
            {SIDES.map((side) => (
              <button key={side} type="button" aria-haspopup="dialog" onClick={() => setPicking(side)}>
                <PlayerPhoto player={matchup[side].player} size={32} eager />
                <strong>{matchup[side].player.name}</strong>
                <span>
                  Change<span className="srOnly"> player</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <section className={styles.matchup} aria-label="The match">
          <div className={styles.settings}>
            <div role="group" aria-label="Court">
              {SURFACES.map((s) => (
                <button key={s} type="button" aria-pressed={s === surface} onClick={() => setting({ surface: s })}>
                  <Icon name={s} size={18} />
                  {SURFACE_NAMES[s]}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Match length">
              {LENGTHS.map((n) => (
                <button key={n} type="button" aria-pressed={n === bestOf} onClick={() => setting({ bestOf: n })}>
                  Best of {n}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.cards}>
            <div className={styles.players}>
              {SIDES.map((side) => (
                <PlayerCard key={side} pick={matchup[side]} end={side === "b"} />
              ))}
            </div>
          </div>
          <div className={styles.careers}>
            {SIDES.map((side) => (
              <Career
                key={side}
                pick={matchup[side]}
                surface={surface}
                end={side === "b"}
                taken={matchup[flip(side)].era.id}
                onChange={(era) => change({ [side]: { ...matchup[side], era } })}
              />
            ))}
          </div>
          <div ref={picks} className={styles.picks} role="group" aria-label="Your pick" tabIndex={-1} data-locked={locked || undefined}>
            {SIDES.map((side) => {
              const picked = mine && take === side;
              return (
                <button key={side} type="button" aria-pressed={picked} aria-disabled={locked || undefined} onClick={() => !locked && call(side)}>
                  {picked ? <Ball size={24} drop /> : <Ring size={24} />}
                  {matchup[side].player.country && <Flag country={matchup[side].player.country} width={24} />}
                  <span>
                    {picked ? "Picked" : "Pick"} {name(side)}
                  </span>
                </button>
              );
            })}
          </div>
          <div ref={outcome} className={styles.outcome} data-played={played ? "" : undefined}>
            {SIDES.map((side) => (
              <span key={side} className={styles.chance} data-side={side} data-favourite={(played && percent[side] >= 50) || undefined}>
                <span className="srOnly">{name(side)}’s chance: </span>
                {played ? `${percent[side]}%` : "–"}
              </span>
            ))}
            <div className={styles.verdict} role="status">
              {/* A new key opens it again for a new ticket. */}
              <div key={ticket ?? "blank"}>
                <h2>
                  {verdict.mark && <Mark result={verdict.mark} size={24} />}
                  {verdict.title}
                </h2>
                <p>
                  {verdict.hot && <Icon name="hotTake" size={18} />}
                  {verdict.line}
                </p>
              </div>
            </div>
            <div className={styles.line}>{played ? <ChanceBar a={chance} /> : <i />}</div>
          </div>
        </section>

        <aside className={styles.side} aria-label="Your ticket">
          <Ticket matchup={matchup} played={played} chance={chance} outlook={outlook} />
          <div className={styles.actions}>
            <button type="button" className={button.main} disabled={!played} onClick={again}>
              <Icon name="again" size={18} />
              Simulate again
            </button>
            <button type="button" className={button.quiet} disabled={!played} onClick={share}>
              <Icon name="share" size={18} />
              Share this ticket
            </button>
          </div>
          <p className={styles.note} role="status">
            {shared || (score.played > 0 && `You’ve called ${score.right} of ${score.played}. CourtTake AI has called ${score.ours}.`)}
          </p>
        </aside>

        <div className={styles.more}>
          <Explained matchup={matchup} played={played} chance={chance} outlook={outlook} facts={facts} />
          <section className={styles.how}>
            <div>
              <h2>How the match is played</h2>
              <p>
                CourtTake AI works out each player’s chance from our Elo ratings, which are built from every match they played. The records, serves and returns above
                are what those matches looked like, and they don’t change the chance a second time. The match is then drawn point by point to fit that chance, with serves as strong
                as they usually are on this court. So the points of the simulated match don’t measure either player’s real serve.
              </p>
            </div>
            <div>
              <h2>How different years are compared</h2>
              <p>
                “Peak” is a player’s best 52 weeks, and the bars under a name show how good each year was on this court. The ratings measure how far each player
                stood above the rivals of their own time, so they can’t tell you what a champion of the 1970s would do with a modern racket. That part is for
                you to argue about.
              </p>
              {asOf && <p>“Now” counts results up to the week of {longDate(asOf)}.</p>}
            </div>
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

/**
 * What the two players really did. It is fetched as soon as they are chosen, so it is there when the fan picks.
 * Undefined while it is on its way, and null when there is none.
 */
function useFacts(a: string, b: string, first: { pair: string; facts: Facts | null }) {
  const pair = `a=${a}&b=${b}`;
  const [known, setKnown] = useState<Record<string, Facts | null>>({ [first.pair]: first.facts });
  const missing = !(pair in known);
  useEffect(() => {
    if (!missing) return;
    const stop = new AbortController();
    fetch(`/what-if/facts?${pair}`, { signal: stop.signal })
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null)
      .then((facts: Facts | null) => {
        if (!stop.signal.aborted) setKnown((k) => ({ ...k, [pair]: facts }));
      });
    return () => stop.abort();
  }, [pair, missing]);
  return known[pair];
}
