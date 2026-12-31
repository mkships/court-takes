import Link from "next/link";
import { chanceOf, modelPick, otherSide, pointsFor } from "@/lib/scoring";
import type { BoardMatch } from "@/lib/types";
import styles from "./today.module.css";

const favouriteChance = (m: BoardMatch) => chanceOf(m, modelPick(m));

/** Three takes on the day, each worked out from its numbers. `titles` is the tournament whose title chances to link to. */
export function Arguments({ eight, rest, titles }: { eight: BoardMatch[]; rest: BoardMatch[]; titles?: { key: string; name: string } }) {
  const closest = eight.reduce((best, m) => (favouriteChance(m) < favouriteChance(best) ? m : best));
  const boldest = eight.reduce((best, m) => (favouriteChance(m) > favouriteChance(best) ? m : best));
  const favourite = boldest[modelPick(boldest)];
  const outsider = boldest[otherSide(modelPick(boldest))];
  const outsiderChance = 100 - favouriteChance(boldest);
  const safest = rest.reduce<BoardMatch | undefined>((best, m) => (!best || favouriteChance(m) > favouriteChance(best) ? m : best), undefined);
  const { a, b } = closest;

  return (
    <section className={styles.arguments}>
      <h2>Worth arguing about</h2>
      <article>
        <h3>{closest.chanceA === 50 ? `${a.short} against ${b.short} is a coin flip.` : `Nothing is closer than ${a.short} against ${b.short}.`}</h3>
        <p>{closest.chanceA === 50 ? closest.why : `The model has it at ${closest.chanceA}–${100 - closest.chanceA}.`}</p>
      </article>
      {outsiderChance < 50 && (
        <article>
          <h3>
            {outsider.short} beating {favourite.short} is worth {pointsFor(outsiderChance)} points.
          </h3>
          <p>It’s the biggest Hot Take of the day. The model gives it {outsiderChance}%.</p>
        </article>
      )}
      {safest && (
        <article>
          <h3>Nobody is safer than {safest[modelPick(safest)].short}.</h3>
          <p>
            {favouriteChance(safest)}% against {safest[otherSide(modelPick(safest))].short}. Is anyone brave enough to argue?
          </p>
        </article>
      )}
      {titles && (
        <Link href={`/title-chances?event=${encodeURIComponent(titles.key)}`} className={styles.titles}>
          Who wins {titles.name}?
        </Link>
      )}
    </section>
  );
}
