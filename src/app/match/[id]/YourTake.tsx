"use client";

import { FeaturedMatch } from "@/components/FeaturedMatch";
import { useTakes } from "@/lib/takes";
import type { BoardMatch, Surface } from "@/lib/types";

/** A practice match shows its result only once the fan has asked for that day's results. */
export function YourTake({ match, surface, practiceDay }: { match: BoardMatch; surface: Surface; practiceDay?: string }) {
  const { revealed } = useTakes();
  const over = practiceDay ? revealed.includes(practiceDay) : !!match.outcome;
  return <FeaturedMatch match={match} surface={surface} title="Your take" detail={`${match.tour}, best of ${match.bestOf}`} state={over ? "over" : "open"} />;
}
