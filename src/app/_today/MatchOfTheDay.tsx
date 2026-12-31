"use client";

import { FeaturedMatch } from "@/components/FeaturedMatch";
import { useTakes } from "@/lib/takes";
import type { BoardMatch, Surface } from "@/lib/types";

export function MatchOfTheDay({ dayId, match, surface }: { dayId: string; match: BoardMatch; surface: Surface }) {
  const over = useTakes().revealed.includes(dayId);
  return <FeaturedMatch match={match} surface={surface} title="Match of the day" detail={`${match.tour}, best of ${match.bestOf}`} state={over ? "over" : "open"} />;
}
