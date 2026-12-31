import type { DrawMatch, Slot } from "../src/lib/titles/chances.ts";
import type { ArchiveMatch } from "../src/lib/results/archive.ts";

const ROUNDS = ["F", "SF", "QF", "R16", "R32", "R64", "R128"];

/**
 * Rebuilds a finished draw from its results: whoever the champion beat in the final heads the
 * other half, and so on down. Which half is on top is not known, and does not change a chance.
 * `from` starts at a later round, such as R32. Null when results are missing or it was no knockout.
 */
export function rebuildDraw(matches: ArchiveMatch[], from?: string): { slots: Slot[]; matches: DrawMatch[] } | null {
  const final = matches.filter((m) => m.round === "F");
  if (final.length !== 1 || matches.some((m) => !ROUNDS.includes(m.round))) return null;
  const depth = from ? ROUNDS.indexOf(from) + 1 : Math.max(...matches.map((m) => ROUNDS.indexOf(m.round))) + 1;
  const played: DrawMatch[] = [];
  let complete = true;
  function section(id: string, level: number): Slot[] {
    if (level === depth) return [{ player: id }];
    const m = matches.find((x) => x.round === ROUNDS[level] && x.winner.id === id);
    if (!m) {
      // Only the first round has byes.
      if (level !== depth - 1) complete = false;
      return [...section(id, level + 1), ...Array<Slot>(2 ** (depth - level - 1)).fill("bye")];
    }
    played.push({ round: depth - 1 - level, a: m.winner.id, b: m.loser.id, winner: m.winner.id });
    return [...section(id, level + 1), ...section(m.loser.id, level + 1)];
  }
  const slots = section(final[0].winner.id, 0);
  return complete ? { slots, matches: played } : null;
}
