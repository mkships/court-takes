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
      <ul>
        <li>
          <h3>
            {closest.a.short} against {closest.b.short} is {favouriteChance(closest) < 53 ? "a coin flip" : "the closest call"}.
          </h3>
          <p>{closest.why}</p>
        </li>
        <li>
          <h3>
            {outsider.short} beating {boldest[modelPick(boldest)].short} is worth {pointsFor(outsiderChance)} points.
          </h3>
          <p>It’s the biggest Hot Take of the day. The model gives it {outsiderChance}%.</p>
        </li>
        {safest && (
          <li>
            <h3>Nobody is safer than {safest[modelPick(safest)].short}.</h3>
            <p>
              {favouriteChance(safest)}% against {safest[otherSide(modelPick(safest))].short}. Is anyone brave enough to argue?
            </p>
          </li>
        )}
      </ul>
    </section>
  );
}
