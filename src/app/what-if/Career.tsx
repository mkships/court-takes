"use client";

import type { PointerEvent } from "react";
import type { Surface } from "@/lib/types";
import { careerYears } from "@/lib/what-if/eras";
import type { Era, Pick } from "@/lib/what-if/matchup";
import styles from "./Career.module.css";

/**
 * Which version of a player to play with. Every year of the career is a bar, as high as the player was good on this
 * court, and a tap or a drag along the bars picks the year. Peak and Now have a button each.
 */
export function Career({ pick, surface, end, taken, onChange }: { pick: Pick; surface: Surface; end?: boolean; taken: string; onChange: (era: Era) => void }) {
  const { player, era } = pick;
  const years = careerYears(player.eras, surface);
  const special = player.eras.filter((e) => e.label.startsWith("Peak") || e.label === "Now");
  const seasons = years.flatMap((y) => y.era ?? []);
  const on = era.years ? years.filter((y) => y.era && y.year >= era.years!.from && y.year <= era.years!.to).map((y) => y.year) : [];

  const choose = (next?: Era) => next && next.id !== era.id && next.id !== taken && onChange(next);

  /** The season under the pointer, or the nearest one where a year had no matches. */
  function follow(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const place = ((event.clientX - box.left) / box.width) * years.length - 0.5;
    const near = years.map((y, i) => ({ ...y, off: Math.abs(i - place) })).filter((y) => y.era);
    choose(near.reduce((x, y) => (y.off < x.off ? y : x)).era);
  }

  return (
    <div className={styles.career} data-end={end || undefined}>
      <div className={styles.special} role="group" aria-label={`${player.name}’s version`}>
        {special.map((e) => (
          <button key={e.id} type="button" aria-pressed={e.id === era.id} disabled={e.id === taken} onClick={() => choose(e)}>
            {e.label === "Now" ? "Now" : "Peak"}
          </button>
        ))}
      </div>
      {years.length > 0 && (
        <div
          className={styles.years}
          style={{ maxWidth: years.length * 26 }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            follow(e);
          }}
          onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && follow(e)}
        >
          {/* The bars are drawn for the eye and the finger. This is the same choice for a keyboard or a screen reader. */}
          <input
            type="range"
            className="srOnly"
            aria-label={`${player.name}’s season`}
            aria-valuetext={era.label}
            min={0}
            max={seasons.length - 1}
            value={Math.max(0, seasons.findIndex((e) => e.id === era.id || e.years!.from === era.years?.to))}
            onChange={(e) => choose(seasons[Number(e.target.value)])}
          />
          <div className={styles.bars} aria-hidden="true">
            {years.map((y) => (
              <i key={y.year} data-on={on.includes(y.year) || undefined}>
                {y.era && <b style={{ height: `${16 + y.height * 84}%` }} />}
              </i>
            ))}
          </div>
          <p aria-hidden="true">
            <span>{years[0].year}</span>
            {years.length > 2 && <span>{years.at(-1)!.year}</span>}
          </p>
        </div>
      )}
    </div>
  );
}
