import type { BestOf, Tour } from "../types.ts";

/**
 * How likely each player is to win a knockout tournament. It is worked out exactly from the
 * draw, not by simulating: a player's chance of winning a round is the chance they are still
 * in, times their chance against each possible opponent, weighed by how likely that
 * opponent is to be there. Every single match comes from `winChance`.
 */

/** A place in the draw: a player's id, a bye, or a player not known yet, such as a qualifier. */
export type Slot = { player: string } | "bye" | "unknown";

/** A match that has been listed or played. `round` counts from 0, the first round of this draw. */
export interface DrawMatch {
  round: number;
  a: string;
  b: string;
  winner: string | null;
}

export interface TitleChance {
  player: string;
  /** `reach[r]` is the chance of playing in round r, from 0 to 1. The last one is the chance of the title. */
  reach: number[];
  title: number;
  /** Lost already. */
  out: boolean;
}

/** `null` stands for a player not known yet. */
export type Beats = (a: string | null, b: string | null) => number;

export const roundsIn = (slots: Slot[]) => {
  const rounds = Math.log2(slots.length);
  if (!Number.isInteger(rounds) || rounds < 1) throw new Error(`A draw needs 2, 4, 8 … places, not ${slots.length}`);
  return rounds;
};

/**
 * Puts late changes into the draw. The schedule shows a new pairing before the draw does: a
 * qualifier's name, or a lucky loser who takes the place of someone who withdrew.
 */
export function applyChanges(slots: Slot[], matches: DrawMatch[]): Slot[] {
  const next = [...slots];
  const at = (id: string) => next.findIndex((s) => typeof s === "object" && s.player === id);
  for (const m of [...matches].sort((x, y) => x.round - y.round)) {
    const [ia, ib] = [at(m.a), at(m.b)];
    if (ia >= 0 === ib >= 0) continue;
    const [known, id] = ia >= 0 ? [ia, m.b] : [ib, m.a];
    if (m.round === 0 && next[known ^ 1] !== "bye") next[known ^ 1] = { player: id };
    if (m.round === 1) {
      // In round 2, a new name can only have replaced someone with a bye.
      const pair = ((known >> 1) ^ 1) << 1;
      const place = [pair, pair + 1].find((i) => next[i] !== "bye" && next[i ^ 1] === "bye");
      if (place !== undefined) next[place] = { player: id };
    }
  }
  return next;
}

export function titleChances(slots: Slot[], matches: DrawMatch[], beats: Beats): TitleChance[] {
  const rounds = roundsIn(slots);
  // Playing in a round proves every earlier round was won, even if that result is missing.
  const won = new Map<string, number>();
  const out = new Set<string>();
  const atLeast = (id: string, n: number) => won.set(id, Math.max(won.get(id) ?? 0, n));
  for (const m of matches) {
    atLeast(m.a, m.round);
    atLeast(m.b, m.round);
    if (!m.winner) continue;
    atLeast(m.winner, m.round + 1);
    out.add(m.winner === m.a ? m.b : m.a);
  }

  const id = slots.map((s) => (typeof s === "object" ? s.player : null));
  let still = slots.map((s): number => (s === "bye" ? 0 : 1));
  const reach = [still];
  for (let r = 0; r < rounds; r++) {
    const half = 2 ** r;
    const next = slots.map(() => 0);
    for (let start = 0; start < slots.length; start += 2 * half) {
      const section = Array.from({ length: 2 * half }, (_, i) => start + i);
      const known = section.find((i) => id[i] !== null && (won.get(id[i]!) ?? 0) > r);
      if (known !== undefined) {
        next[known] = 1;
        continue;
      }
      for (const i of section) {
        if (still[i] === 0) continue;
        const from = i < start + half ? start + half : start;
        let chance = 0;
        let someone = 0;
        for (let j = from; j < from + half; j++) {
          if (still[j] === 0) continue;
          someone += still[j];
          chance += still[j] * beats(id[i], id[j]);
        }
        // An empty half is a bye.
        next[i] = still[i] * (chance + Math.max(0, 1 - someone));
      }
    }
    reach.push((still = next));
  }
  return slots
    .flatMap((_, i) => (id[i] === null ? [] : [{ player: id[i]!, reach: reach.map((r) => r[i]), title: still[i], out: out.has(id[i]!) }]))
    .sort((x, y) => y.title - x.title || y.reach.reduce((s, n) => s + n, 0) - x.reach.reduce((s, n) => s + n, 0) || x.player.localeCompare(y.player));
}

export interface Exit {
  player: string;
  round: number;
  /** The chance of losing to them there, from 0 to 1. */
  chance: number;
}

/** Who each player is most likely to lose to, and where. This is the reason given for a title chance. */
export function likelyExits(slots: Slot[], chances: TitleChance[], beats: Beats): Map<string, Exit> {
  const reach = new Map(chances.map((c) => [c.player, c.reach]));
  const id = slots.map((s) => (typeof s === "object" ? s.player : null));
  const exits = new Map<string, Exit>();
  id.forEach((me, i) => {
    if (!me) return;
    let best: Exit | undefined;
    for (let r = 0; r < roundsIn(slots); r++) {
      const start = ((i >> r) ^ 1) << r;
      for (let j = start; j < start + 2 ** r; j++) {
        const them = id[j];
        if (!them) continue;
        const [mine, theirs] = [reach.get(me)!, reach.get(them)!];
        // Settled already, so neither side can still lose this match.
        if (mine[r + 1] === 1 || theirs[r + 1] === 1) continue;
        const chance = mine[r] * theirs[r] * beats(them, me);
        if (chance > (best?.chance ?? 0)) best = { player: them, round: r, chance };
      }
    }
    if (best) exits.set(me, best);
  });
  return exits;
}

/** "Round 1", "Quarterfinal" and so on, as the round's place in this draw. Null when it isn't part of a knockout. */
export function roundIndex(name: string, rounds: number): number | null {
  const fromEnd = ["Final", "Semifinal", "Quarterfinal"].indexOf(name);
  if (fromEnd >= 0) return rounds - 1 - fromEnd >= 0 ? rounds - 1 - fromEnd : null;
  const n = Number(/^Round (\d)$/.exec(name)?.[1]);
  return n >= 1 && n <= rounds - 3 ? n - 1 : null;
}

/** `first` is the number of the draw's first round, for a draw that begins later than round 1. */
export function roundName(index: number, rounds: number, first = 1): string {
  return ["Final", "Semifinal", "Quarterfinal"][rounds - 1 - index] ?? `Round ${index + first}`;
}

/**
 * The rating given to a player not known yet. The typical qualifier in the archive from 2022
 * to 2025 rated 1610 to 1660 on every surface, on both tours.
 */
export const QUALIFIER = 1640;

/** ATP slams are best of 5; every other tour match is best of 3. */
export const bestOfIn = (tour: Tour, slam: boolean): BestOf => (tour === "ATP" && slam ? 5 : 3);
