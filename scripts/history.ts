import { newRatings, rateMatch, type PlayerRatings } from "../src/lib/elo.ts";
import type { ArchiveMatch } from "../src/lib/results/archive.ts";

/**
 * Plays the archive through the ratings model. `before` sees each match with both
 * ratings as they stood when it started, `after` once they have moved.
 */
export function replay(
  matches: ArchiveMatch[],
  { before, after }: { before?: (m: ArchiveMatch, winner: PlayerRatings, loser: PlayerRatings) => void; after?: (m: ArchiveMatch, winner: PlayerRatings, loser: PlayerRatings) => void },
) {
  const ratings = new Map<string, PlayerRatings>();
  const get = (id: string) => {
    let found = ratings.get(id);
    if (!found) ratings.set(id, (found = newRatings()));
    return found;
  };
  for (const match of matches) {
    const winner = get(match.winner.id);
    const loser = get(match.loser.id);
    before?.(match, winner, loser);
    if (match.walkover) continue;
    const slam = match.level === "G";
    rateMatch(winner.overall, loser.overall, slam);
    if (match.surface) rateMatch(winner[match.surface], loser[match.surface], slam);
    after?.(match, winner, loser);
  }
  return ratings;
}
