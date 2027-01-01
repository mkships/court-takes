import type { SetScore } from "@/db/schema";
import type { Side, Surface, Tour } from "@/lib/types";
import type { FetchedMatch as Match, FetchedPlayer, FetchedScore, Level, Status } from "./types";

/*
 * Turns Tennis API rows into our Match shape. Checked against real responses on
 * 2026-12-31: see docs/match-data.md. Any field can still be missing, and a row
 * we can't identify is dropped, never guessed.
 */

export type Row = Record<string, unknown>;
export const obj = (v: unknown): Row => (v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : {});
export const str = (v: unknown): string | null => {
  const s = typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "";
  return s === "" ? null : s;
};
export const int = (v: unknown): number | null => {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isInteger(n) ? n : null;
};
/** A country's three letters. The API writes "N/A" where it has none. */
const code = (v: unknown) => str(v)?.match(/^[A-Z]{3}$/)?.[0] ?? null;
const time = (v: unknown): string | null => {
  const s = str(v);
  if (!s) return null;
  // The API documents these as UTC. A bare "2026-12-31T09:30:00" would otherwise be read as local time.
  const t = Date.parse(/(Z|[+-]\d\d:?\d\d)$/i.test(s) || !s.includes("T") ? s : s + "Z");
  return Number.isNaN(t) ? null : new Date(t).toISOString();
};

/** API tour levels. 0 and 1 are ITF and Challenger, which the site leaves out. */
const LEVELS: Record<number, Level> = { 2: "tour", 3: "masters", 4: "slam", 5: "team", 7: "finals" };
/** Zone groups are far below tour level, though the API gives them the same rank as the Davis Cup itself. */
const MINOR_TIE = /\bGroup (I|II|III|IV|V)\b/i;
const UNITED_CUP = /^United Cup\b/i;

function levelOf(t: Row): Level | undefined {
  const level = LEVELS[int(t.rankId) ?? int(obj(t.rank).id) ?? -1];
  const name = str(t.name) ?? "";
  if (level === "team" && MINOR_TIE.test(name)) return undefined;
  return level === "tour" && UNITED_CUP.test(name) ? "team" : level;
}

/** "Wimbledon - London" is Wimbledon, and "Davis Cup, World Group, Q, HUN-USA 0-4" must not carry the score. */
function eventName(name: string, level: Level): string {
  const plain = name.replace(/\s+\d+-\d+$/, "");
  const at = plain.lastIndexOf(" - ");
  if (at < 0) return plain;
  const [title, city] = [plain.slice(0, at), plain.slice(at + 3)];
  return level === "slam" || level === "team" || title.toLowerCase().includes(city.toLowerCase()) ? title : plain;
}

const SURFACES: Record<string, Surface> = {
  "1": "hard", hard: "hard", acrylic: "hard",
  "2": "clay", clay: "clay",
  "3": "hard", "i.hard": "hard",
  "5": "grass", grass: "grass",
};
const ROUNDS: Record<number, string> = {
  0: "Pre-qualifying", 1: "Qualifying 1", 2: "Qualifying 2", 3: "Qualifying 3", 22: "Qualifying 4", 25: "Qualifying 5",
  4: "Round 1", 5: "Round 2", 6: "Round 3", 7: "Round 4", 8: "Round robin",
  9: "Quarterfinal", 24: "Quarterfinal", 10: "Semifinal", 11: "Bronze medal match", 12: "Final",
  13: "Match 1", 14: "Match 2", 15: "Match 3", 16: "Match 4", 17: "Match 5",
};
export const QUALIFYING = new Set([0, 1, 2, 3, 22, 25]);

/** What the API calls a player it has not identified. */
export const UNKNOWN = "Unknown Player";

export function matchId(tour: Tour, tournamentId: number, roundId: number, p1: number, p2: number): string {
  // A result row lists the winner first, so ids are sorted to find the same match again.
  return [tour.toLowerCase(), tournamentId, roundId, Math.min(p1, p2), Math.max(p1, p2)].join("-");
}

export function player(row: Row, n: 1 | 2): FetchedPlayer | null {
  const p = obj(row[`player${n}`]);
  const id = int(p.id) ?? int(row[`player${n}Id`]);
  const name = str(p.name);
  if (id === null || id <= 0 || !name || name.includes("/") || name === UNKNOWN) return null; // "/" marks a doubles team
  return { id: String(id), name, country: code(p.countryAcr), seed: int(p.seed) ?? int(row[`seed${n}`]) }; // "WC" and "Q" are not seeds
}

/** Whether a row is a singles match the site covers, so one we then can't read is worth reporting. */
export function isCovered(row: unknown): boolean {
  const r = obj(row);
  const t = obj(r.tournament);
  const names = [obj(r.player1).name, obj(r.player2).name].map((n) => str(n) ?? "");
  const round = int(r.roundId) ?? int(obj(r.round).id) ?? -1;
  return (
    levelOf(t) !== undefined &&
    r.playersToBeDecided !== true && !QUALIFYING.has(round) && names.every((n) => n !== "" && n !== UNKNOWN && !n.includes("/"))
  );
}

function base(row: Row, tour: Tour, now: string): Match | null {
  const t = obj(row.tournament);
  const a = player(row, 1);
  const b = player(row, 2);
  const tid = int(t.id) ?? int(row.tournamentId);
  const roundId = int(row.roundId) ?? int(obj(row.round).id);
  const level = levelOf(t);
  const name = str(t.name);
  if (!a || !b || tid === null || roundId === null || !level || !name) return null;
  if (QUALIFYING.has(roundId)) return null;
  const court = str(t.courtId) ?? str(obj(t.court).id) ?? str(obj(t.court).name) ?? str(t.court) ?? str(row.court);
  const surface = court ? SURFACES[court.toLowerCase()] : undefined;
  // The event's date is its nominal Monday, which can fall after its first matches.
  const days = [time(t.date), time(t.firstMatchDate)].flatMap((d) => (d ? [d.slice(0, 10)] : [])).sort();
  const startsOn = days[0] ?? time(row.date)?.slice(0, 10);
  if (!surface || !startsOn) return null;
  return {
    id: matchId(tour, tid, roundId, Number(a.id), Number(b.id)),
    tour,
    tournament: { id: `api-${tour.toLowerCase()}-${tid}`, name: eventName(name, level), sourceName: name, country: code(t.country) ?? code(t.countryAcr), level, surface, startsOn },
    round: ROUNDS[roundId] ?? "Main draw",
    // The schedule leaves best_of out, and results leave it empty for retirements.
    bestOf: (int(row.best_of) ?? (tour === "ATP" && level === "slam" ? 5 : 3)) === 5 ? 5 : 3,
    startsAt: null,
    a,
    b,
    status: "scheduled",
    winner: null,
    sets: [],
    updatedAt: now,
  };
}

export function parseScheduled(row: unknown, now: string): Match | null {
  const r = obj(row);
  const tour = str(r.type)?.toUpperCase();
  if ((tour !== "ATP" && tour !== "WTA") || r.playersToBeDecided === true) return null;
  const m = base(r, tour, now);
  if (!m) return null;
  return { ...m, startsAt: r.startTimeStatus === "not_scheduled" ? null : time(r.date) };
}

/** "7-6(4) 6-4" or "6-3 2-1 ret.", first number is the winner's. Returns [] for walkovers ("w/o"). */
export function parseSets(score: string | null): SetScore[] {
  return [...(score ?? "").matchAll(/(\d{1,2})-(\d{1,2})(?:\s*\((\d{1,2})\))?/g)].map(([, a, b, t]) => ({
    a: Number(a),
    b: Number(b),
    ...(t === undefined ? {} : { tiebreak: Number(t) }),
  }));
}

const RESULTS: Record<string, Status> = {
  completed: "finished", retired: "retired", walkover: "walkover", default: "defaulted",
};

/** Result rows list the winner as player1. */
export function parseResult(row: unknown, tour: Tour, now: string): Match | null {
  const r = obj(row);
  const status = RESULTS[str(r.result_type)?.toLowerCase() ?? ""];
  const m = base(r, tour, now);
  if (!m || !status) return null;
  const sets = parseSets(str(r.result));
  if (status === "finished" && sets.length < 2) return null; // no usable score yet; try again next time
  return { ...m, startsAt: time(r.date), status, winner: "a", sets };
}

/** Ids of matches in play now. Empty matchKeys and unknown shapes are skipped. */
export function parseLive(row: unknown): string | null {
  const r = obj(row);
  const tour = str(r.tourType)?.toUpperCase();
  if ((tour !== "ATP" && tour !== "WTA") || str(r.status)?.toLowerCase() !== "inplay") return null;
  const parts = (str(r.matchKey) ?? str(r.matchId) ?? "").split("-").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n))) return null;
  const [p1, p2, tid, round] = parts as [number, number, number, number];
  return matchId(tour, tid, round, p1, p2);
}

/**
 * One match, looked up before the results list has it. The score is from player1's side here, whoever won.
 * It has no tiebreak points, and is marked unofficial. A match that stopped early has too few sets, and
 * nothing says why, so that one waits for the results list.
 */
export function parseMatch(row: unknown, bestOf: 3 | 5, now: string): FetchedScore | "in_progress" | "official" | null {
  const r = obj(row);
  // Once a result is official the live score is gone. `result` doesn't say who won, and the API's lists write
  // it from the winner's side, so reading it here could pick the wrong winner. The results list names them.
  if (!r.liveResult && str(r.result)) return "official";
  const live = obj(r.liveResult);
  const status = str(live.status)?.toLowerCase();
  if (status === "inplay") return "in_progress";
  const [a, b, winnerId] = [player(r, 1), player(r, 2), str(live.winnerId)];
  if (status !== "ended" || !a || !b || (winnerId !== a.id && winnerId !== b.id)) return null;
  const sets = parseSets(str(live.score));
  const winner: Side = winnerId === a.id ? "a" : "b";
  const won = (side: Side) => sets.filter((s) => isWonBy(s, side)).length;
  if (won(winner) !== (bestOf + 1) / 2 || won("a") + won("b") !== sets.length) return null;
  return { a, b, status: "finished", winner, sets, updatedAt: now };
}

export const isWonBy = (s: SetScore, side: Side) => {
  const [mine, theirs] = side === "a" ? [s.a, s.b] : [s.b, s.a];
  return mine >= 6 && mine > theirs && (mine - theirs >= 2 || mine === 7);
};

const flip = (s: Side): Side => (s === "a" ? "b" : "a");

/** Combine what we hold with what just arrived. A finished match never goes back to scheduled. */
export function merge(old: Match | undefined, next: Match): Match {
  if (!old) return next;
  const same = old.a.id === next.a.id;
  const oriented: Match = same
    ? next
    : {
        ...next,
        a: next.b,
        b: next.a,
        winner: next.winner && flip(next.winner),
        sets: next.sets.map((s) => ({ ...s, a: s.b, b: s.a })),
      };
  const oldDone = old.winner !== null;
  const newDone = next.winner !== null;
  if (oldDone && !newDone) return old;
  return {
    ...oriented,
    a: { ...oriented.a, seed: oriented.a.seed ?? old.a.seed, country: oriented.a.country ?? old.a.country },
    b: { ...oriented.b, seed: oriented.b.seed ?? old.b.seed, country: oriented.b.country ?? old.b.country },
    // Keep the scheduled start once a result arrives: it is what picks were locked against.
    startsAt: newDone ? (old.startsAt ?? oriented.startsAt) : oriented.startsAt,
    // A match moved to a later time is no longer in progress.
    status: !newDone && old.status === "in_progress" && !(next.startsAt && next.startsAt > next.updatedAt) ? "in_progress" : oriented.status,
  };
}
