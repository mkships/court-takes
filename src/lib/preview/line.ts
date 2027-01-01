import type { Take } from "./check.ts";

/** Plain text for a match where the stats favour nobody. Beside the win chances it says nothing new. */
const BARE = /^(The model leans .+|Nearly even)\.$/;

/** False when the preview's line only repeats the chances and the prediction has a real reason. */
export const usesLine = (line: string | null | undefined, why: string | null | undefined): line is string => !!line && !(why && BARE.test(line));

/** The one line under a match: the preview's, unless that only repeats the chances and the prediction has a real reason. */
export const reasonOf = (line: string | null | undefined, why: string | null | undefined) =>
  named(usesLine(line, why) ? line : (why ?? null));

/** Previews are written about "the model". Fans know it as CourtTake AI. */
export const named = <T extends string | null>(text: T) => (text?.replace(/\bthe model\b/gi, "CourtTake AI") ?? null) as T;

/** The list has these beside each player, so a sentence about nothing else would say them twice. */
const IN_COLUMNS = /^(chance|h2h|form|last_results|(rank|seed)_[ab])$/;

/** One or two more sentences of a preview for the match list: a point for each player if there is one, and new facts before the line's own. */
export function moreOf(take: Take): string[] {
  const best = (list: Take["favourite"]) => {
    const useful = list.filter((s) => !s.facts.every((f) => IN_COLUMNS.test(f)));
    const isNew = (s: (typeof list)[number]) => s.facts.some((f) => !IN_COLUMNS.test(f) && !take.line.facts.includes(f));
    return [...useful.filter(isNew), ...useful.filter((s) => !isNew(s))];
  };
  const [first, ...others] = best(take.favourite);
  const [against, ...rest] = best(take.underdog);
  return [first, against, ...others, ...rest].filter((s) => s !== undefined).slice(0, 2).map((s) => named(s.text));
}
