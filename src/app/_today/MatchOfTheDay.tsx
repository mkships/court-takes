"use client";

import { FeaturedMatch } from "@/components/FeaturedMatch";
import { useDay } from "@/lib/today-state";
import type { BoardMatch } from "@/lib/types";
import type { WhichDay } from "./DailyEight";

export function MatchOfTheDay({ day, match }: { day: WhichDay; match: BoardMatch }) {
  const { state } = useDay(day, [match]);
  return <FeaturedMatch match={match} title="Match of the day" detail={`${match.tour}, best of ${match.bestOf}`} state={state(match)} preview={!match.real || match.preview} />;
}
