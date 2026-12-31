import { chanceOf, modelPick, otherSide, pointsFor } from "@/lib/scoring";
import type { BoardMatch } from "@/lib/types";
import styles from "./today.module.css";

const favouriteChance = (m: BoardMatch) => chanceOf(m, modelPick(m));

/** Three talking points, each worked out from the day's numbers. */
export function Arguments({ eight, rest }: { eight: BoardMatch[]; rest: BoardMatch[] }) {
  const closest = eight.reduce((best, m) => (favouriteChance(m) < favouriteChance(best) ? m : best));
  const boldest = eight.reduce((best, m) => (favouriteChance(m) > favouriteChance(best) ? m : best));
  const outsider = boldest[otherSide(modelPick(boldest))];
  const outsiderChance = 100 - favouriteChance(boldest);
  const safest = rest.reduce<BoardMatch | undefined>((best, m) => (!best || favouriteChance(m) > favouriteChance(best) ? m : best), undefined);

  return (
    <section className={styles.arguments}>
      <h2>Worth arguing about</h2>
      <div>
        <h3>Closest match</h3>
        <p>
          <span className="figures">
            {closest.chanceA}–{100 - closest.chanceA}
          </span>
          is {closest.a.short} against {closest.b.short}. {closest.why}
        </p>
      </div>
      <div>
        <h3>Biggest Hot Take</h3>
        <p>
          <span className="figures">{pointsFor(outsiderChance)}</span>
          points if you pick {outsider.short} and you’re right. The model gives that {outsiderChance}%.
        </p>
      </div>
      {safest && (
        <div>
          <h3>Safest match of the round</h3>
          <p>
            <span className="figures">{favouriteChance(safest)}%</span>
            for {safest[modelPick(safest)].short} against {safest[otherSide(modelPick(safest))].short}. Is anyone brave enough to argue?
          </p>
        </div>
      )}
    </section>
  );
}
