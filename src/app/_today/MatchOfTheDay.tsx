"use client";

import { FeaturedMatch } from "@/components/FeaturedMatch";
import { useTakes } from "@/lib/takes";
import type { BoardMatch } from "@/lib/types";

export function MatchOfTheDay({ dayId, match }: { dayId: string; match: BoardMatch }) {
  const over = useTakes().revealed.includes(dayId);
  return <FeaturedMatch match={match} title="Match of the day" detail={`${match.tour}, best of ${match.bestOf}`} state={over ? "over" : "open"} preview />;
}
