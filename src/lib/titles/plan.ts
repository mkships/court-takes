import type { Level } from "../matches/types";
import { applyChanges, type DrawMatch, type Slot } from "./chances";

const HOUR = 3_600_000;
/** Team events and the tour finals are not knockouts from the first match. */
const KNOCKOUT: Level[] = ["slam", "masters", "tour"];
/** Matches and results come first: draws only use what is left above this. */
export const KEEP = 12;
const MOST_TRIES = 4;
const WAIT = 8 * HOUR;

export interface PlannedEvent {
  id: string;
  level: Level;
  slots: Slot[] | null;
  requests: number;
  fetchedAt: Date | null;
  matches: DrawMatch[];
  /** True once a match of the main draw has started. */
  started: boolean;
}

export const unknownIn = (slots: Slot[], matches: DrawMatch[]) => applyChanges(slots, matches).filter((s) => s === "unknown").length;

/** The events whose draw to ask for on this run, most important first. Most events need one request in all. */
export function planDraws(events: PlannedEvent[], now: Date, remaining: number): PlannedEvent[] {
  return events
    .filter((e) => {
      if (!KNOCKOUT.includes(e.level) || e.requests >= MOST_TRIES) return false;
      if (e.fetchedAt && now.getTime() - e.fetchedAt.getTime() < WAIT) return false;
      // The schedule fills in most qualifiers. Ask again only when play has begun and someone is still missing.
      return !e.slots || (e.started && unknownIn(e.slots, e.matches) > 0);
    })
    .sort((x, y) => KNOCKOUT.indexOf(x.level) - KNOCKOUT.indexOf(y.level) || x.id.localeCompare(y.id))
    .slice(0, Math.max(0, Math.min(4, remaining - KEEP)));
}
