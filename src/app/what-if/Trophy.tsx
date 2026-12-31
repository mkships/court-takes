import type { Tour } from "@/lib/types";
import type { Slam } from "@/lib/what-if/why";

/*
 * The seven singles trophies as small pictures. `scripts/draw-trophies.ts` draws them, all 64 high and simple
 * enough to read at the size of an emoji. The slam's name always stands nearby.
 */
type Cup = [file: string, width: number];
const US_OPEN: Cup = ["us-open", 64];
const CUPS: Record<Slam, Record<Tour, Cup>> = {
  "Australian Open": { ATP: ["australian-open-men", 60], WTA: ["australian-open-women", 46] },
  "Roland Garros": { ATP: ["roland-garros-men", 66], WTA: ["roland-garros-women", 52] },
  Wimbledon: { ATP: ["wimbledon-men", 46], WTA: ["wimbledon-women", 50] },
  // Both champions get the same cup.
  "US Open": { ATP: US_OPEN, WTA: US_OPEN },
};

export function Trophy({ slam, tour, size }: { slam: Slam; tour: Tour; size: number }) {
  const [file, width] = CUPS[slam][tour];
  // eslint-disable-next-line @next/next/no-img-element -- a drawing, so there is nothing to optimise
  return <img src={`/trophies/${file}.svg`} alt="" width={Math.round((size * width) / 64)} height={size} />;
}
