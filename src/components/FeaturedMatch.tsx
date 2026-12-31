import type { BoardMatch, MatchState, Surface } from "@/lib/types";
import { Compare, type CompareRow } from "./Compare";
import { Court } from "./Court";
import styles from "./FeaturedMatch.module.css";
import { MatchCard } from "./MatchCard";
import { TakePanel } from "./TakePanel";

/** One match as a court to pick on, with what the take means and its numbers. Use it once on a page. `preview` links to the match's own page. */
export function FeaturedMatch({ match, surface, title, state, preview }: { match: BoardMatch; surface: Surface; title: string; state: MatchState; preview?: boolean }) {
  const { a, b } = match;

  const rows: CompareRow[] = [];
  if (match.rankA || match.rankB) rows.push({ label: "World ranking", a: match.rankA ?? "None", b: match.rankB ?? "None" });
  if (match.winsA !== undefined && match.winsB !== undefined) rows.push({ label: "Head-to-head wins", a: match.winsA, b: match.winsB });

  return (
    <section aria-label={title}>
      <h2 className={styles.title}>{title}</h2>
      <MatchCard match={match} state={state} preview={preview} stacked>
        <Court match={match} surface={surface} state={state} />
        <TakePanel match={match} state={state} wide hint="Tap a side of the court to pick" />
        {rows.length > 0 && (
          <div className={styles.numbers}>
            <Compare a={a.short} b={b.short} rows={rows} />
          </div>
        )}
      </MatchCard>
    </section>
  );
}
