"use client";

import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { FeaturedMatch } from "@/components/FeaturedMatch";
import { Icon } from "@/components/Icon";
import { useTakes, wasJustPicked } from "@/lib/takes";
import { useDay } from "@/lib/today-state";
import type { BoardMatch, Day, Surface } from "@/lib/types";
import { Meter } from "./Meter";
import { Picks } from "./Picks";
import { nextToPick } from "./next-to-pick";
import styles from "./today.module.css";

export type WhichDay = Pick<Day, "id" | "practice">;

/** Long enough to see the ball land and read what the pick means. */
const LOOK = 2000;

const never = () => () => {};

/**
 * The day's matches one at a time, each on its own court. A pick slides on to the next match that needs one, and after
 * the last comes the list of every pick. A swipe, the balls and the two buttons go anywhere, at any time.
 */
export function DailyEight({ day, eight, surface }: { day: WhichDay; eight: BoardMatch[]; surface: Surface }) {
  const { picks, state } = useDay(day, eight);
  const { reasons } = useTakes();
  const [at, setAt] = useState(0);
  const section = useRef<HTMLElement>(null);
  const deck = useRef<HTMLOListElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const last = eight.length;

  const go = useCallback((to: number, smooth = true) => {
    clearTimeout(timer.current);
    const list = deck.current;
    const slide = list?.children[to] as HTMLElement | undefined;
    if (!list || !slide) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Focus can't stay on a match that is out of view.
    if (list.contains(document.activeElement)) slide.focus({ preventScroll: true });
    const behavior = smooth && !calm ? "smooth" : "instant";
    list.scrollTo({ left: slide.offsetLeft - (list.children[0] as HTMLElement).offsetLeft, behavior });
    // On a phone the end of a match can be further down than the start of the next one.
    const top = section.current!.getBoundingClientRect().top;
    if (smooth && top < 0) scrollBy({ top, behavior });
  }, []);

  // Someone who comes back starts at the first match without a pick. The browser's picks are there from the second render.
  const ready = useSyncExternalStore(never, () => true, () => false);
  const first = nextToPick(eight, picks, state, 0);
  // The row stays out of sight until it stands there, so nobody sees a finished match first and then a jump.
  const started = useRef(false);
  useLayoutEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    if (first) go(first, false);
    // React doesn't set this one, so it stays.
    deck.current!.dataset.placed = "";
  }, [ready, first, go]);

  // A new pick, or a reason for it, moves on. Changing a pick or taking it back doesn't.
  const id = eight[at]?.id;
  const pick = id && picks[id];
  const reason = id && reasons[id];
  const before = useRef({ id, pick, reason });
  const moveOn = useEffectEvent(() => go(nextToPick(eight, picks, state, at)));
  // Only these, and the place changes with the match: saving a pick refreshes the matches, and that must not stop the clock.
  useEffect(() => {
    const was = before.current;
    before.current = { id, pick, reason };
    clearTimeout(timer.current);
    if (!id || was.id !== id || !wasJustPicked(id)) return;
    if (!(pick && !was.pick) && !(reason && !was.reason)) return;
    // On a phone the answer to a pick can be under the bottom bar.
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!was.pick) deck.current?.children[at]?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: calm ? "instant" : "smooth" });
    timer.current = setTimeout(() => moveOn(), LOOK);
  }, [id, pick, reason, at]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const onScroll = () => {
    const list = deck.current!;
    const slides = [...list.children] as HTMLElement[];
    const from = list.scrollLeft + slides[0].offsetLeft;
    const far = (i: number) => Math.abs(slides[i].offsetLeft - from);
    const nearest = slides.reduce((best, _, i) => (far(i) < far(best) ? i : best), 0);
    // The last one can't scroll all the way to the left.
    setAt(list.scrollLeft + list.clientWidth >= list.scrollWidth - 2 ? last : nearest);
  };
  const stay = () => clearTimeout(timer.current);

  return (
    <section ref={section} id="daily-takes" className={styles.eight} aria-label="Pick the Daily Takes" onPointerDown={stay} onKeyDown={stay}>
      <div className={styles.bar}>
        <h1>The Daily Takes</h1>
        <Meter eight={eight} picks={picks} state={state} at={at} onGo={go} />
        <button type="button" className={styles.step} disabled={!at} onClick={() => go(at - 1)}>
          <Icon name="back" />
          <span>Back</span>
        </button>
        <button type="button" className={styles.step} disabled={at === last} onClick={() => go(at + 1)}>
          <span>{at === last - 1 ? "My picks" : "Next"}</span>
          <Icon name="next" />
        </button>
      </div>
      <p className={styles.how}>Pick who wins. Underdogs earn more. Beat CourtTake.</p>
      <ol ref={deck} className={styles.deck} onScroll={onScroll}>
        {eight.map((m, i) => (
          <li key={m.id} tabIndex={-1} aria-label={`Match ${i + 1} of ${last}: ${m.a.short} against ${m.b.short}`} onClick={i === at ? undefined : () => go(i)}>
            <div inert={i !== at}>
              <FeaturedMatch match={m} surface={m.surface ?? surface} state={state(m)} preview={!m.real || m.preview} lead={!i} />
            </div>
          </li>
        ))}
        <li tabIndex={-1} aria-label="All your picks" onClick={at === last ? undefined : () => go(last)}>
          <div inert={at !== last}>
            <Picks day={day} eight={eight} onGo={go} />
          </div>
        </li>
      </ol>
    </section>
  );
}
