"use client";

import { FeaturedMatch } from "@/components/FeaturedMatch";
import { useDay } from "@/lib/today-state";
import type { BoardMatch, Surface } from "@/lib/types";
import styles from "./page.module.css";

/** A practice match shows its result only once the fan has asked for that day's results. */
export function YourTake({ match, surface, practiceDay, calledOff }: { match: BoardMatch; surface: Surface; practiceDay?: string; calledOff?: boolean }) {
  const { state } = useDay({ id: practiceDay ?? "", practice: !!practiceDay }, [match]);
  return (
    <div>
      {calledOff && <p className={styles.notice}>This match was called off.</p>}
      <FeaturedMatch match={match} surface={surface} title="Your take" state={calledOff ? "locked" : state(match)} />
    </div>
  );
}
