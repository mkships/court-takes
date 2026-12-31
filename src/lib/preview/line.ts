/** Plain text for a match where the stats favour nobody. Beside the win chances it says nothing new. */
const BARE = /^(The model leans .+|Nearly even)\.$/;

/** The one line under a match: the preview's, unless that only repeats the chances and the prediction has a real reason. */
export const reasonOf = (line: string | null | undefined, why: string | null | undefined) =>
  named(line && !(why && BARE.test(line)) ? line : (why ?? null));

/** Previews are written about "the model". Fans know it as CourtTake. */
export const named = <T extends string | null>(text: T) => (text?.replace(/\bthe model\b/gi, "CourtTake") ?? null) as T;
