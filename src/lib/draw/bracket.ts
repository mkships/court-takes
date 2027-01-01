import type { Slot } from "../titles/chances.ts";

/**
 * A fan's call on every match of a knockout draw.
 *
 * A call is the place in the draw that wins the match, not a player. So when a qualifier gets a name, or a lucky loser
 * takes over from someone who pulls out, the call goes with the place.
 *
 * Matches are numbered through the draw: round 1 from top to bottom, then round 2, up to the final.
 */
export type Calls = (number | null)[];

/** The places that fill one page of the draw: 16, which play down to one quarterfinalist in a draw of 128. */
export const PART = 16;

export const roundsOf = (places: number) => Math.log2(places);
/** The first match of a round. `round` counts from 0. */
export const firstOf = (places: number, round: number) => places - places / 2 ** round;
export const matchesIn = (places: number, round: number) => places / 2 ** (round + 1);

export function whereIs(places: number, match: number) {
  let round = 0;
  while (match >= firstOf(places, round + 1)) round++;
  return { round, index: match - firstOf(places, round) };
}

export const matchAt = (places: number, round: number, index: number) => firstOf(places, round) + index;

/** The match the winner goes on to. Null after the final. */
export function nextOf(places: number, match: number) {
  const { round, index } = whereIs(places, match);
  return round + 1 < roundsOf(places) ? matchAt(places, round + 1, index >> 1) : null;
}

/** The two places that meet in a match, as far as they are known. */
export function sidesOf(places: number, winners: Calls, match: number): [number | null, number | null] {
  const { round, index } = whereIs(places, match);
  if (round === 0) return [2 * index, 2 * index + 1];
  const before = firstOf(places, round - 1) + 2 * index;
  return [winners[before], winners[before + 1]];
}

/** True when nobody plays: the other place is a bye. */
export const isBye = (slots: Slot[], match: number) => match < slots.length / 2 && (slots[2 * match] === "bye" || slots[2 * match + 1] === "bye");

/** No calls yet. Whoever has a bye is through already. */
export const blank = (slots: Slot[]): Calls => Array.from({ length: slots.length - 1 }, (_, m) => (isBye(slots, m) ? (slots[2 * m] === "bye" ? 2 * m + 1 : 2 * m) : null));

/** How many matches a fan has to call. */
export const toCall = (slots: Slot[]) => slots.length - 1 - slots.filter((s) => s === "bye").length;

export function countCalls(slots: Slot[], calls: Calls, matches = calls.map((_, m) => m)) {
  const real = matches.filter((m) => !isBye(slots, m));
  return { made: real.filter((m) => calls[m] !== null).length, of: real.length };
}

/** Calls a match. Whoever was called before is taken out of the rounds after it. */
export function call(calls: Calls, match: number, place: number): Calls {
  const places = calls.length + 1;
  const was = calls[match];
  if (was === place || !sidesOf(places, calls, match).includes(place)) return calls;
  const next = [...calls];
  next[match] = place;
  for (let m = nextOf(places, match); was !== null && m !== null && next[m] === was; m = nextOf(places, m)) next[m] = null;
  return next;
}

/** The chance, from 0 to 1, that one place beats another. */
export type PlaceBeats = (a: number, b: number) => number;

/** Fills every open match with the favourite, and keeps the calls already made. `matches` limits it to a part of the draw. */
export function fill(calls: Calls, beats: PlaceBeats, matches?: number[]): Calls {
  const places = calls.length + 1;
  const only = matches && new Set(matches);
  const next = [...calls];
  for (let m = 0; m < next.length; m++) {
    if (next[m] !== null || (only && !only.has(m))) continue;
    const [a, b] = sidesOf(places, next, m);
    if (a !== null && b !== null) next[m] = beats(a, b) >= 0.5 ? a : b;
  }
  return next;
}

/** The matches of one page of the draw, a list for each round. The last page is what is left: in a draw of 128, the quarterfinals on. */
export function partsOf(places: number): number[][][] {
  const rounds = roundsOf(places);
  const inPart = roundsOf(PART);
  const parts = places / PART;
  const range = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i);
  const sections = range(0, parts).map((p) => range(0, inPart).map((r) => range(firstOf(places, r) + p * (PART / 2 ** (r + 1)), PART / 2 ** (r + 1))));
  return parts === 1 ? sections : [...sections, range(inPart, rounds - inPart).map((r) => range(firstOf(places, r), matchesIn(places, r)))];
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** A whole draw in a short link: one bit for each match, top or bottom. Only a finished draw has a code. */
export function encodeCalls(calls: Calls): string | null {
  const places = calls.length + 1;
  const bits = calls.map((c, m) => (c === null ? null : sidesOf(places, calls, m)[0] === c ? 0 : 1));
  if (bits.includes(null)) return null;
  let code = "";
  for (let i = 0; i < bits.length; i += 6) code += LETTERS[[0, 1, 2, 3, 4, 5].reduce((n, j) => n * 2 + (bits[i + j] ?? 0), 0)];
  return code;
}

export function decodeCalls(slots: Slot[], code: string): Calls | null {
  const places = slots.length;
  if (code.length !== Math.ceil((places - 1) / 6) || [...code].some((c) => !LETTERS.includes(c))) return null;
  const calls: Calls = blank(slots);
  for (let m = 0; m < calls.length; m++) {
    if (calls[m] !== null) continue;
    const bit = (LETTERS.indexOf(code[Math.floor(m / 6)]) >> (5 - (m % 6))) & 1;
    calls[m] = sidesOf(places, calls, m)[bit];
  }
  return calls;
}
