"use client";

import { Flag } from "@/components/Flag";
import { Icon } from "@/components/Icon";
import { Mark } from "@/components/Mark";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import { isBye, matchAt, sidesOf, whereIs } from "@/lib/draw/bracket";
import { isHot } from "@/lib/draw/score";
import type { DrawPlace } from "@/lib/draw/types";
import { asPercent } from "@/lib/elo";
import type { DrawState } from "./MyDraw";
import styles from "./my-draw.module.css";

export const shortName = (p: DrawPlace | undefined) => (typeof p === "object" ? p.short : p === "bye" ? "Bye" : "Qualifier");
export const fullName = (p: DrawPlace | undefined) => (typeof p === "object" ? p.name : shortName(p));

/** One match of the draw: two names to tap. Once it is played, the fan's call gets its mark. */
export function Match({ state, match, onCall, photos }: { state: DrawState; match: number; onCall: (match: number, place: number) => void; photos?: boolean }) {
  const { draw, slots, calls, places, model, beats, results, out, closed } = state;
  const sides = sidesOf(places, calls, match);
  const winner = results[match];
  const free = isBye(slots, match);
  const [a, b] = sides;
  const chance = a !== null && b !== null && !free ? asPercent(beats(a, b)) : null;
  const { round } = whereIs(places, match);
  const played = winner !== null && !free;

  return (
    <div className={styles.match} data-photos={photos || undefined}>
      {sides.map((place, i) => {
        if (place === null) return <span key={i} className={styles.empty} />;
        const who = draw.places[place];
        if (who === "bye") return <span key={i} className={styles.empty}>Bye</span>;
        const called = calls[match] === place;
        const share = chance === null ? null : i === 0 ? chance : 100 - chance;
        // Lost before this match, so they were never in it.
        const gone = round > 0 && out.has(place) && results[matchAt(places, round - 1, place >> round)] !== place;
        const hot = called && !free && isHot(model, match, place);
        return (
          <button
            key={i}
            type="button"
            disabled={closed || free}
            aria-pressed={called}
            data-gone={gone || undefined}
            data-won={(played && winner === place) || undefined}
            aria-label={`${fullName(who)}${share === null ? "" : `, ${share}%`}${hot ? ", Hot Take" : ""}`}
            onClick={() => onCall(match, place)}
          >
            {photos && typeof who === "object" ? <PlayerPhoto player={who} size={30} /> : <Flag country={typeof who === "object" ? who.country : undefined} width={18} />}
            <span className={styles.name}>
              {shortName(who)}
              {/* A quarterfinal has no room for the flame and the seed beside a long name. */}
              {typeof who === "object" && who.seed && !(photos && hot) && <small>({who.seed})</small>}
            </span>
            {hot && !played && <Icon name="hotTake" size={15} />}
            {played ? called && <Mark result={winner === place ? "right" : "wrong"} size={17} /> : share !== null && <span className={styles.share}>{share}%</span>}
          </button>
        );
      })}
      {played && !sides.includes(winner) && <p className={styles.actual}>{shortName(draw.places[winner])} won it</p>}
    </div>
  );
}
