import type { BoardMatch, MatchState, Surface } from "@/lib/types";
import { Court } from "./Court";
import styles from "./FeaturedMatch.module.css";
import { MatchCard } from "./MatchCard";
import { TakePanel } from "./TakePanel";

/** One match as a court to pick on, with what the take means under it. Show one at a time. `preview` links to the match's own page, and `lead` marks the match of the day. */
export function FeaturedMatch({ match, surface, title, state, preview, lead }: { match: BoardMatch; surface: Surface; title?: string; state: MatchState; preview?: boolean; lead?: boolean }) {
  const { a, b } = match;

  return (
    <section aria-label={title ?? `${a.name} against ${b.name}`}>
      {title && <h2 className={styles.title}>{title}</h2>}
      <MatchCard match={match} state={state} preview={preview} lead={lead}>
        <Court match={match} surface={surface} state={state} />
        <TakePanel match={match} state={state} />
      </MatchCard>
    </section>
  );
}
