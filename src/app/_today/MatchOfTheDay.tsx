"use client";

import { FeaturedMatch } from "@/components/FeaturedMatch";
import { useDay } from "@/lib/today-state";
import type { BoardMatch, Surface } from "@/lib/types";
import type { WhichDay } from "./DailyEight";

export function MatchOfTheDay({ day, match, ...look }: { day: WhichDay; match: BoardMatch; court?: "whole" | "buttons"; surface?: Surface }) {
  const { state } = useDay(day, [match]);
  return <FeaturedMatch match={match} title="Match of the day" detail={`${match.tour}, best of ${match.bestOf}`} state={state(match)} {...look} />;
}
