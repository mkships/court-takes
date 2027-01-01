"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Ball, Ring } from "@/components/Ball";
import { Icon } from "@/components/Icon";
import pill from "@/components/Pill.module.css";
import { Choice, SubHeader } from "@/components/SubHeader";
import { blank, call, countCalls, fill, partsOf, roundsOf, whereIs } from "@/lib/draw/bracket";
import { beatsIn, modelDraw, reachOf, slotsOf } from "@/lib/draw/model";
import { after, losersIn } from "@/lib/draw/score";
import { fitting, saveDraw, useDraws, useReady } from "@/lib/draw/store";
import type { FanDraw, FanDrawEvent } from "@/lib/draw/types";
import type { Tour } from "@/lib/types";
import { LastEight } from "./LastEight";
import { Part } from "./Part";
import { Side } from "./Side";
import styles from "./my-draw.module.css";

/** Long enough to see the last call land. */
const LOOK = 1300;
const TOURS = [
  { value: "ATP", label: "ATP" },
  { value: "WTA", label: "WTA" },
] as const;

export function MyDraw({ event }: { event: FanDrawEvent }) {
  const [tour, setTour] = useState<Tour>("ATP");
  // The browser's own calls are there from the second render, and then the page starts where the fan left off.
  const ready = useReady();
  const draw = event.draws.find((d) => d.tour === tour) ?? event.draws[0];
  return (
    <>
      <SubHeader>
        <strong>{event.name}</strong>
        <span data-extra>
          <Icon name={event.surface} />
          {event.surface[0].toUpperCase() + event.surface.slice(1)} court
        </span>
        <Choice label="Tour" options={TOURS} value={tour} onChange={setTour} />
      </SubHeader>
      <div className={`wrap ${styles.page}`}>
        <TheDraw key={`${tour} ${ready}`} event={event} draw={draw} />
      </div>
    </>
  );
}

/** What every part of the page needs to know about the draw and the fan's calls. */
export type DrawState = ReturnType<typeof useDraw>;

function useDraw(event: FanDrawEvent, draw: FanDraw) {
  const key = `${event.key}-${draw.tour}`;
  const saved = useDraws()[key];
  const ready = useReady();
  const fixed = useMemo(() => {
    const slots = slotsOf(draw);
    return { slots, beats: beatsIn(draw), model: modelDraw(draw), reach: reachOf(draw), parts: partsOf(slots.length) };
  }, [draw]);
  const { slots } = fixed;
  const places = slots.length;
  const calls = useMemo(() => (saved ? fitting(slots, saved.calls) : blank(slots)), [saved, slots]);
  const rounds = saved?.rounds ?? 0;
  const results = useMemo(() => after(draw.results, rounds), [draw, rounds]);
  const out = useMemo(() => losersIn(places, results), [places, results]);
  const count = countCalls(slots, calls);
  return {
    ...fixed, draw, event, key, places, calls, rounds, results, out, ready,
    count,
    complete: count.made === count.of,
    /** No more calls once the first match has started. */
    closed: rounds > 0,
    over: rounds === roundsOf(places),
  };
}

function TheDraw({ event, draw }: { event: FanDrawEvent; draw: FanDraw }) {
  const state = useDraw(event, draw);
  const { key, slots, calls, parts, rounds, ready, closed, beats, places } = state;
  const last = parts.length - 1;
  const partDone = parts.map((p) => {
    const { made, of } = countCalls(slots, calls, p.flat());
    return made === of;
  });
  // Someone who comes back starts at the first part that isn't finished.
  const [at, setAt] = useState(() => (!ready ? 0 : partDone.includes(false) ? partDone.indexOf(false) : last));
  /** The round a phone shows, where there is room for one. */
  const [round, setRound] = useState(0);
  const [fresh, setFresh] = useState<number>();
  const section = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const go = (to: number, toRound = 0) => {
    clearTimeout(timer.current);
    setAt(to);
    setRound(toRound);
    const top = section.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) scrollBy({ top, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  /** A finished round moves a phone on to the next one, and a finished part moves on to the next part. */
  const moveOn = (before: typeof calls, now: typeof calls) => {
    clearTimeout(timer.current);
    const done = (list: typeof calls, matches: number[]) => countCalls(slots, list, matches).made === countCalls(slots, list, matches).of;
    const part = parts[at];
    if (done(now, part.flat())) {
      if (done(before, part.flat()) || at === last) return;
      const next = parts.findIndex((p, i) => i !== at && !done(now, p.flat()));
      if (next >= 0) timer.current = setTimeout(() => go(next), LOOK);
      return;
    }
    if (done(now, part[round]) && !done(before, part[round]) && round < part.length - 1) timer.current = setTimeout(() => go(at, round + 1), LOOK / 2);
  };

  const save = (next: typeof calls, match?: number) => {
    setFresh(match);
    saveDraw(key, { calls: next, rounds });
    moveOn(calls, next);
  };
  const onCall = (match: number, place: number) => save(call(calls, match, place), match);
  const fillPart = () => save(fill(calls, beats, parts[at].flat()));
  const fillAll = () => {
    save(fill(calls, beats));
    go(last, 2);
  };
  const play = (to: number) => {
    saveDraw(key, { calls, rounds: to });
    // Show where that round was played.
    const inPart = parts[0].length;
    if (to > inPart) go(last, to - inPart - 1);
    else if (to > 0) go(at === last ? 0 : at, to - 1);
  };
  const again = () => {
    saveDraw(key, { calls: blank(slots), rounds: 0 });
    go(0);
  };

  const names = parts.slice(0, -1).map((p) => {
    const seats = p[0].flatMap((m) => [draw.places[2 * m], draw.places[2 * m + 1]]).filter((x) => typeof x === "object");
    return seats.reduce((best, x) => ((x.seed ?? 99) < (best.seed ?? 99) ? x : best)).short;
  });

  return (
    <div className={styles.game}>
      <section ref={section} className={styles.main} aria-label="Call the draw">
        <div className={styles.bar}>
          <h1>My Draw</h1>
          <div className={styles.meter}>
            {parts.map((p, i) => (
              <button key={i} type="button" aria-current={i === at || undefined} aria-label={`${i === last ? "The last eight" : `Part ${i + 1}, ${names[i]}`}${partDone[i] ? ", finished" : ""}`} onClick={() => go(i)}>
                {partDone[i] ? <Ball size={i === last ? 26 : 22} drop={fresh !== undefined && p.flat().includes(fresh)} /> : <Ring size={i === last ? 26 : 22} />}
              </button>
            ))}
          </div>
          <button type="button" className={`${pill.pill} ${styles.step}`} disabled={!at} onClick={() => go(at - 1)}>
            <Icon name="back" size={18} />
            <span>Back</span>
          </button>
          <button type="button" className={`${pill.pill} ${styles.step}`} disabled={at === last} onClick={() => go(at + 1)}>
            <span>{at === last - 1 ? "Last eight" : "Next"}</span>
            <Icon name="next" size={18} />
          </button>
        </div>
        {at === last ? (
          <h2 className="srOnly">The last eight</h2>
        ) : (
          <div className={styles.head}>
            <h2>
              {names[at]}’s part<span> of the draw</span>
            </h2>
            {!closed && !partDone[at] && (
              <button type="button" className={`${pill.pill} ${pill.small}`} onClick={fillPart}>
                <Icon name="withModel" size={16} />
                Favourites for the rest
              </button>
            )}
          </div>
        )}
        {at === last ? (
          <LastEight state={state} part={parts[at]} round={round} onRound={setRound} onCall={onCall} fresh={fresh} />
        ) : (
          <Part state={state} part={parts[at]} round={round} onRound={setRound} onCall={onCall} />
        )}
      </section>
      <Side state={state} onFill={fillAll} onPlay={play} onAgain={again} onGo={(match) => go(Math.max(0, parts.findIndex((p) => p.flat().includes(match))), Math.min(whereIs(places, match).round, 3))} />
    </div>
  );
}
