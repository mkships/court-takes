"use client";

import { useTakes } from "@/lib/takes";
import type { BoardMatch } from "@/lib/types";
import { Court } from "./Court";

/** One match on its own page. A practice match shows its result only once the fan has asked for that day's results. */
export function MatchCourt({ match, practiceDay, detail }: { match: BoardMatch; practiceDay?: string; detail: string }) {
  const { revealed } = useTakes();
  return <Court match={match} title="Your take" detail={detail} settled={practiceDay ? revealed.includes(practiceDay) : !!match.outcome} />;
}
