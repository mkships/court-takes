import { place } from "../format.ts";

/** Fewer places apart than this is no story. */
const APART = 8;

/** Where the official ranking and our Elo part: who is first, then the top-ten Elo player the ranking has furthest down. */
export function disagreement(official: { name: string; position: number }[], elo: { name: string; position: number; rank: number | null }[]): string[] {
  const [first, best] = [official[0], elo[0]];
  if (!first || !best) return [];
  const lines = [first.name === best.name ? `${first.name} is first on both lists.` : `The ranking has ${first.name} first. Elo has ${best.name}.`];
  const [far] = elo.slice(0, 10).filter((p) => p.rank && p.rank - p.position >= APART).sort((x, y) => y.rank! - y.position - (x.rank! - x.position));
  if (far) lines.push(`${far.name} is ${place(far.position)} by Elo and ${place(far.rank!)} in the ranking.`);
  return lines;
}
