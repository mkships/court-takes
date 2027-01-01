import type { Tour } from "../types.ts";

/** Where a share link has the day for the Daily Eight, a draw has its event and tour: "draw-practice-atp". */
export const shareDay = (event: string, tour: Tour) => `draw-${event}-${tour.toLowerCase()}`;

export function fromShareDay(day: string): { event: string; tour: Tour } | null {
  const found = /^draw-([a-z0-9-]+)-(atp|wta)$/.exec(day);
  return found && { event: found[1], tour: found[2].toUpperCase() as Tour };
}
