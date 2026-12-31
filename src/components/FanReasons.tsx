import { MIN_FANS } from "@/lib/recap/day";
import { disagreement, REASONS, topReasons } from "@/lib/takes/reasons";
import { fanReasons } from "@/lib/takes/server";
import type { MatchPlayer } from "@/lib/types";
import styles from "./FanReasons.module.css";

/** What fans on each side of a match point to. Hidden until picks lock and enough fans have given a reason. */
export async function FanReasons({ match }: { match: { id: string; a: MatchPlayer; b: MatchPlayer } }) {
  const counts = (await fanReasons([match.id]))[match.id];
  if (!counts) return null;
  const given = [counts.a, counts.b].flatMap((side) => Object.values(side)).reduce((sum, n) => sum + n, 0);
  if (given < MIN_FANS) return null;
  const line = disagreement(match, counts);
  return (
    <section className={styles.block}>
      <h2>Why fans picked each side</h2>
      {line && <p>{line}</p>}
      <div className={styles.sides}>
        {(["a", "b"] as const).map((side) => {
          const top = topReasons(counts[side]);
          return (
            <div key={side}>
              <h3>{match[side].short}</h3>
              {top.length ? (
                <ul>
                  {top.map(({ reason, share }) => (
                    <li key={reason}>
                      {REASONS[reason]} <b className="figures">{share}%</b>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No reasons given.</p>
              )}
            </div>
          );
        })}
      </div>
      <p className={styles.note}>
        From {given.toLocaleString("en")} fans who gave a reason. Each player&apos;s top three.
      </p>
    </section>
  );
}
