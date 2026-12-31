import { int, obj, str } from "../matches/parse.ts";
import type { FetchedPlayer } from "../matches/types.ts";
import type { Tour } from "../types.ts";

const HOST = "tennis-api-atp-wta-itf.p.rapidapi.com";

export interface RankedRow {
  player: FetchedPlayer;
  position: number;
  points: number;
}

export interface RankingList {
  /** The Monday it was published, YYYY-MM-DD. */
  asOf: string;
  rows: RankedRow[];
}

/** One request holds the top 500. */
export const rankingPath = (tour: Tour) => `/tennis/v2/${tour.toLowerCase()}/ranking/singles?pageSize=500&pageNo=1`;

/** Null when the list isn't usable. A list with a hole near the top would show a wrong order. */
export function parseRanking(body: unknown): RankingList | null {
  const data = obj(body).data;
  if (!Array.isArray(data)) return null;
  const asOf = str(obj(data[0]).date)?.slice(0, 10);
  const rows = data.map(obj).flatMap((r): RankedRow[] => {
    const p = obj(r.player);
    const [id, name, position, points] = [int(p.id), str(p.name), int(r.position), int(r.point) ?? int(r.rankingPoints)];
    if (!id || !name || !position || points === null || str(r.date)?.slice(0, 10) !== asOf) return [];
    const country = str(p.countryAcr);
    return [{ player: { id: String(id), name, country: country === "N/A" ? null : country, seed: null }, position, points }];
  });
  rows.sort((x, y) => x.position - y.position);
  if (!asOf || !/^\d{4}-\d\d-\d\d$/.test(asOf) || rows.length < 100 || rows[99]!.position > 105) return null;
  return { asOf, rows };
}

export async function fetchRanking(tour: Tour, key: string, fetcher: typeof fetch = fetch): Promise<RankingList | null> {
  const res = await fetcher(`https://${HOST}${rankingPath(tour)}`, {
    headers: { "X-RapidAPI-Key": key, "X-RapidAPI-Host": HOST },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Tennis API answered ${res.status} for the ${tour} ranking`);
  return parseRanking(await res.json());
}
