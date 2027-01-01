import { PillLink } from "@/components/Pill";
import { chanceOf, modelPick, otherSide, pointsFor } from "@/lib/scoring";
import { startWith } from "@/lib/take-text";
import type { BoardMatch } from "@/lib/types";
import styles from "./today.module.css";

const favouriteChance = (m: BoardMatch) => chanceOf(m, modelPick(m));

/** On a real day a finished match is no longer worth arguing about. A practice day keeps its results secret, so all of them stay. */
const undecided = (m: BoardMatch) => !(m.real && m.outcome);

/** Up to three takes on the day, each worked out from its numbers. `titles` is the tournament whose title chances to link to, and `draw` links to My Draw. */
export function Arguments({ titles, draw, ...day }: { eight: BoardMatch[]; rest: BoardMatch[]; titles?: { key: string; name: string }; draw?: boolean }) {
  const eight = day.eight.filter(undecided);
  const rest = day.rest.filter(undecided);
  if (!eight.length) return null;
  const closest = eight.reduce((best, m) => (favouriteChance(m) < favouriteChance(best) ? m : best));
  const boldest = eight.reduce((best, m) => (favouriteChance(m) > favouriteChance(best) ? m : best));
  const favourite = boldest[modelPick(boldest)];
  const outsider = boldest[otherSide(modelPick(boldest))];
  const outsiderChance = 100 - favouriteChance(boldest);
  const safest = rest.reduce<BoardMatch | undefined>((best, m) => (!best || favouriteChance(m) > favouriteChance(best) ? m : best), undefined);
  const { a, b } = closest;
  const level = closest.chanceA === 50;

  return (
    <section className={styles.arguments}>
      <h2>Worth arguing about</h2>
      <article>
        <h3>{level ? `${startWith(a.short)} against ${b.short} is a coin flip.` : `Nothing is closer than ${a.short} against ${b.short}.`}</h3>
        <p>{level ? closest.why : `CourtTake has it at ${closest.chanceA}–${100 - closest.chanceA}.`}</p>
      </article>
      {boldest !== closest && (
        <article>
          <h3>
            {startWith(outsider.short)} beating {favourite.short} is worth {pointsFor(outsiderChance)} points.
          </h3>
          <p>It’s the biggest Hot Take of the day. CourtTake gives it {outsiderChance}%.</p>
        </article>
      )}
      {safest && favouriteChance(safest) >= favouriteChance(boldest) && (
        <article>
          <h3>Nobody is safer than {safest[modelPick(safest)].short}.</h3>
          <p>
            {favouriteChance(safest)}% against {safest[otherSide(modelPick(safest))].short}. Is anyone brave enough to argue?
          </p>
        </article>
      )}
      {titles && (
        <article>
          <h3>
            Who wins {/Open|Cup|Finals|Olympics/.test(titles.name) ? "the " : ""}
            {titles.name}?
          </h3>
          <PillLink small href={`/title-chances?event=${encodeURIComponent(titles.key)}`} className={styles.titles} aria-label={`Title chances: ${titles.name}`}>
            Title chances
          </PillLink>
        </article>
      )}
      {draw && (
        <PillLink href="/my-draw" className={styles.titles}>
          Call the whole draw
        </PillLink>
      )}
    </section>
  );
}
