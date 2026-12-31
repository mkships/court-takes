import type { SetScore } from "@/db/schema";
import type { Side } from "@/lib/types";
import { sameName } from "./names";
import { int, isWonBy, obj, str } from "./parse";
import { LIKELY_OVER } from "./plan";
import { isDone, type FetchedMatch } from "./types";

/*
 * TenisScore's list of today's matches, for a Daily Eight score the Tennis API
 * can't give us. One request covers every match. It has its own ids, so a match
 * is found by both players' names and its start. See docs/match-data.md.
 */
const URL = "https://tenisscore.com/api/directo";

const HOUR = 3_600_000;
/** By now the Tennis API should have had the score, even if it answered. */
const LATE = { 3: 4 * HOUR, 5: 6 * HOUR };
/** After this only the results list can help: the match stopped early or was put off. */
const STOP = 12 * HOUR;
/** How far apart the two sources' start times can be. */
const SAME_START = 12 * HOUR;

type Wanted = Pick<FetchedMatch, "id" | "tour" | "startsAt" | "status" | "bestOf" | "a" | "b">;

/** The Daily Eight matches to ask about. `answered` holds those the Tennis API was asked about on this run without an error. */
export function needBackup<M extends Wanted>(eight: M[], answered: Set<string>, now: Date): M[] {
  return eight.filter((m) => {
    if (isDone(m) || !m.startsAt) return false;
    const age = now.getTime() - Date.parse(m.startsAt);
    return age >= LIKELY_OVER[m.bestOf] && age <= STOP && (!answered.has(m.id) || age >= LATE[m.bestOf]);
  });
}

/** Games come as one list for each player. `tbp` has both players' tiebreak points, and we keep the loser's. */
function setsOf(score: unknown): SetScore[] | null {
  const { g, tbp } = obj(score);
  if (!Array.isArray(g) || g.length !== 2 || !g.every(Array.isArray) || g[0].length !== g[1].length) return null;
  const sets: SetScore[] = [];
  for (let i = 0; i < g[0].length; i++) {
    const [a, b] = [int(g[0][i]), int(g[1][i])];
    if (a === null || b === null) return null;
    const points = Array.isArray(tbp) && Array.isArray(tbp[i]) ? tbp[i].map(int) : [];
    const [x, y] = points;
    sets.push({ a, b, ...(typeof x === "number" && typeof y === "number" ? { tiebreak: Math.min(x, y) } : {}) });
  }
  return sets;
}

/** The final score of `m` from its own sides, or null when the list has no confirmed, complete one. */
export function readBackup(rows: unknown[], m: Wanted): { winner: Side; sets: SetScore[] } | null {
  const found = rows.flatMap((row) => {
    const r = obj(row);
    const players = Array.isArray(r.j) ? r.j.map((p) => str(obj(p).n)) : [];
    const [one, two] = players;
    const start = Date.parse(str(r.h) ?? "");
    if (players.length !== 2 || !one || !two || one.includes("/") || two.includes("/")) return [];
    if (r.g !== undefined && r.g !== (m.tour === "ATP" ? "m" : "f")) return [];
    if (!m.startsAt || !(Math.abs(start - Date.parse(m.startsAt)) <= SAME_START)) return [];
    if (sameName(m.a.name, one) && sameName(m.b.name, two)) return [{ r, swapped: false }];
    return sameName(m.a.name, two) && sameName(m.b.name, one) ? [{ r, swapped: true }] : [];
  });
  if (found.length !== 1) return null;
  const { r, swapped } = found[0]!;
  // "fin" marks a match that stopped early. Those wait for the results list, which says why.
  if (r.est !== "final" || r.fin || (r.gan !== 1 && r.gan !== 2)) return null;
  const sets = setsOf(r.m)?.map((s) => (swapped ? { ...s, a: s.b, b: s.a } : s));
  const winner: Side = (r.gan === 1) !== swapped ? "a" : "b";
  if (!sets) return null;
  const won = (side: Side) => sets.filter((s) => isWonBy(s, side)).length;
  return won(winner) === (m.bestOf + 1) / 2 && won("a") + won("b") === sets.length ? { winner, sets } : null;
}

/** Today's finished matches, as TenisScore lists them. */
export async function fetchBackup(fetcher: typeof fetch = fetch): Promise<unknown[]> {
  const res = await fetcher(URL, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`TenisScore answered ${res.status}`);
  const { terminados } = obj(await res.json());
  if (!Array.isArray(terminados)) throw new Error("TenisScore's list of finished matches is missing");
  return terminados;
}
