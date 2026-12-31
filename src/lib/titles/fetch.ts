import { int, obj, player, str, UNKNOWN, QUALIFYING } from "../matches/parse";
import type { FetchedPlayer } from "../matches/types";
import type { Tour } from "../types";

const HOST = "tennis-api-atp-wta-itf.p.rapidapi.com";

export type FetchedSlot = FetchedPlayer | "bye" | "unknown";

/** The season an event belongs to. One that starts in the last days of December opens the next year. */
export const seasonOf = (startsOn: string) => Number(startsOn.slice(0, 4)) + (startsOn.slice(5) >= "12-25" ? 1 : 0);

export const drawPath = (tour: Tour, sourceName: string, startsOn: string) =>
  `/tennis/v2/tournament/${tour.toLowerCase()}/${encodeURIComponent(sourceName)}/${seasonOf(startsOn)}/draws`;

/**
 * The places of a draw, from its first-round rows. `draw` numbers the matches of a round from 1,
 * and matches 2n-1 and 2n lead to match n of the next round. Null when any place is missing: a
 * draw with a gap would give everyone near it a wrong chance.
 */
export function parseDraw(body: unknown): FetchedSlot[] | null {
  const singles = obj(body).singles;
  if (!Array.isArray(singles)) return null;
  const rows = singles.map(obj).filter((r) => !QUALIFYING.has(int(r.roundId) ?? 0));
  const first = Math.min(...rows.map((r) => int(r.roundId)!));
  const slots: FetchedSlot[] = [];
  const opening = rows.filter((r) => int(r.roundId) === first);
  for (const row of opening) {
    const n = int(row.draw);
    if (n === null || n < 1 || n > opening.length || slots[2 * n - 2] !== undefined) return null;
    const read = (side: 1 | 2): FetchedSlot => {
      const name = str(obj(row[`player${side}`]).name);
      if (row.isBye === true && !name) return "bye";
      return name && name !== UNKNOWN ? (player(row, side) ?? "unknown") : "unknown";
    };
    slots[2 * n - 2] = read(1);
    slots[2 * n - 1] = read(2);
  }
  return opening.length > 1 && Number.isInteger(Math.log2(opening.length)) ? slots : null;
}

/** One request. Null when the API has no usable draw yet. */
export async function fetchDraw(event: { tour: Tour; sourceName: string; startsOn: string }, key: string, fetcher: typeof fetch = fetch): Promise<FetchedSlot[] | null> {
  const res = await fetcher(`https://${HOST}${drawPath(event.tour, event.sourceName, event.startsOn)}`, {
    headers: { "X-RapidAPI-Key": key, "X-RapidAPI-Host": HOST },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Tennis API answered ${res.status} for the draw of ${event.sourceName}`);
  return parseDraw(await res.json());
}
