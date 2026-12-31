"use client";

import { FeaturedMatch } from "@/components/FeaturedMatch";
import { useDay } from "@/lib/today-state";
import type { BoardMatch, Surface } from "@/lib/types";
import type { WhichDay } from "./DailyEight";

export function MatchOfTheDay({ day, match, surface }: { day: WhichDay; match: BoardMatch; surface: Surface }) {
  const { state } = useDay(day, [match]);
  return <FeaturedMatch match={match} surface={match.surface ?? surface} title="Match of the day" detail={`${match.tour}, best of ${match.bestOf}`} state={state(match)} preview={!match.real} />;
}
