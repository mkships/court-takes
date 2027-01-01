import type { BoardMatch, Side } from "@/lib/types";

/**
 * Why a fan made a pick, chosen from a list, so there is nothing to moderate. The key is
 * what gets stored: never rename one, and only add to the end.
 */
export const REASONS = {
  form: "Form",
  serve: "Serve",
  return: "Return",
  surface: "Surface",
  history: "Past meetings",
  gut: "Gut feeling",
} as const;

/** "You’re 7 of 9 when you …" */
export const TRUSTING: Record<keyof typeof REASONS, string> = {
  form: "go by form",
  serve: "back the serve",
  return: "back the return",
  surface: "go by the surface",
  history: "go by past meetings",
  gut: "trust your gut",
};

export type Reason = keyof typeof REASONS;

export const REASON_KEYS = Object.keys(REASONS) as [Reason, ...Reason[]];

/** What CourtTake AI's reason can rest on: the same list, or a player's record at the tournament. An empty list is the ratings alone. */
export type AiReason = Exclude<Reason, "gut"> | "record";

/** In a sentence: "You say form." */
export const inWords = (reason: Reason | AiReason) => (reason === "record" ? "the record here" : REASONS[reason].toLowerCase());

/** What CourtTake AI says, after the fan has given a reason. It names the player when that is not the one the fan picked. */
export function aiAnswer(match: Pick<BoardMatch, "a" | "b" | "chanceA" | "says">, pick: Side, reason: Reason, past = false): string {
  const say = past ? "said" : "says";
  if (match.chanceA === 50) return `CourtTake AI ${past ? "couldn’t" : "can’t"} split them.`;
  if (!match.says) return "";
  const fav: Side = match.chanceA > 50 ? "a" : "b";
  const same = match.says.some((r) => r === reason);
  const other = pick === fav ? "" : match[fav].short;
  if (!match.says.length) return `CourtTake AI ${past ? "went" : "goes"} by the ratings${other && `, for ${other}`}.`;
  if (same) return other ? `CourtTake AI ${say} ${inWords(reason)} too, but for ${other}.` : `CourtTake AI ${say} the same.`;
  return `CourtTake AI ${say} ${match.says.map(inWords).join(" and ")}${other && `, for ${other}`}.`;
}

export const isReason = (value: unknown): value is Reason => typeof value === "string" && Object.hasOwn(REASONS, value);

export type ReasonCounts = Partial<Record<Reason, number>>;

/** A side's most given reasons, as whole per cents of the fans who gave one for that side. */
export function topReasons(counts: ReasonCounts, most = 3): { reason: Reason; share: number }[] {
  const total = REASON_KEYS.reduce((sum, reason) => sum + (counts[reason] ?? 0), 0);
  return REASON_KEYS.filter((reason) => counts[reason])
    .sort((x, y) => counts[y]! - counts[x]!)
    .slice(0, most)
    .map((reason) => ({ reason, share: Math.round((100 * counts[reason]!) / total) }));
}

/** "Fans on Paul point to form. Fans on Davidovich Fokina point to serve." Undefined when a side has no clear first reason. */
export function disagreement(match: Pick<BoardMatch, "a" | "b">, counts: Record<Side, ReasonCounts>): string | undefined {
  const first = (side: Side) => {
    const [top, next] = topReasons(counts[side], 2);
    return top && counts[side][top.reason] !== (next && counts[side][next.reason]) ? top : undefined;
  };
  const [a, b] = [first("a"), first("b")];
  if (!a || !b) return undefined;
  const say = (reason: Reason) => REASONS[reason].toLowerCase();
  if (a.reason === b.reason) return `Both sides point to ${say(a.reason)}.`;
  return `Fans on ${match.a.short} point to ${say(a.reason)}. Fans on ${match.b.short} point to ${say(b.reason)}.`;
}
