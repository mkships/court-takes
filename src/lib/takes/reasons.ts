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

export type Reason = keyof typeof REASONS;

export const REASON_KEYS = Object.keys(REASONS) as [Reason, ...Reason[]];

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
