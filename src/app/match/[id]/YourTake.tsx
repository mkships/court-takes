"use client";

import { FeaturedMatch } from "@/components/FeaturedMatch";
import { useTakes } from "@/lib/takes";
import type { BoardMatch } from "@/lib/types";

/** A practice match shows its result only once the fan has asked for that day's results. */
export function YourTake({ match, practiceDay }: { match: BoardMatch; practiceDay?: string }) {
  const { revealed } = useTakes();
  const over = practiceDay ? revealed.includes(practiceDay) : !!match.outcome;
  return <FeaturedMatch match={match} title="Your take" detail={`${match.tour}, best of ${match.bestOf}`} state={over ? "over" : "open"} />;
}
