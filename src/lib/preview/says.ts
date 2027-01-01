// What CourtTake AI's one-line reason rests on, in the words fans choose from, so the two can be compared.
// It comes from the facts stored with that line, or from our own fixed sentences. It is never guessed.

import type { AiReason } from "../takes/reasons.ts";
import type { Take } from "./check.ts";
import { buildFacts, chanceHere, favourite, type Fact, type MatchStats } from "./facts.ts";
import { usesLine } from "./line.ts";

const TOPICS: Partial<Record<Fact["topic"], AiReason>> = { form: "form", serve: "serve", return: "return", h2h: "history" };

/** What the preview's line gives for the favourite. Empty when that is only the ratings, rankings or a point for the other player. */
function saysOfLine(stats: MatchStats, line: Take["line"]): AiReason[] {
  if (!line.facts.length) return [];
  const fav = favourite(stats);
  const facts = buildFacts(stats);
  const says = line.facts.flatMap((id): AiReason[] => {
    const fact = facts.find((f) => f.id === id);
    if (!fact) return [];
    if (fact.topic === "surface") {
      // The chance on another court speaks for the favourite only where this court suits them better.
      const there = stats.chance[id.slice("chance_".length) as keyof MatchStats["chance"]];
      return chanceHere(stats, fav) - (fav === "a" ? there : 100 - there) >= 3 ? ["surface"] : [];
    }
    const reason = TOPICS[fact.topic];
    return reason && fact.edge === fav ? [reason] : [];
  });
  return [...new Set(says)].slice(0, 2);
}

/** The sentences of `whyOf` that put the favourite's lead down to the court. The others are about ratings and rankings. */
const FOR_THE_COURT = /’s lead is bigger on .+ than overall\.$| rates higher overall, but .+ is better on .+\.$/;

/** For the reason a page shows, which `reasonOf` chose from the same two. */
export function saysOf(preview: { stats: MatchStats; take: Take } | null, why: string | null): AiReason[] {
  if (preview && usesLine(preview.take.line.text, why)) return saysOfLine(preview.stats, preview.take.line);
  return why && FOR_THE_COURT.test(why) ? ["surface"] : [];
}
