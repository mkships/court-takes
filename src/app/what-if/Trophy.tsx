import type { Tour } from "@/lib/types";
import type { Slam } from "@/lib/what-if/why";

/*
 * The seven singles trophies as small pictures. `scripts/draw-trophies.ts` draws them, all 120 high and each as wide
 * as the real cup. The slam's name always stands nearby.
 */
type Cup = [file: string, width: number];
const US_OPEN: Cup = ["us-open", 106];
const CUPS: Record<Slam, Record<Tour, Cup>> = {
  "Australian Open": { ATP: ["australian-open-men", 97], WTA: ["australian-open-women", 68] },
  "Roland Garros": { ATP: ["roland-garros-men", 128], WTA: ["roland-garros-women", 86] },
  Wimbledon: { ATP: ["wimbledon-men", 68], WTA: ["wimbledon-women", 84] },
  // Both champions get the same cup.
  "US Open": { ATP: US_OPEN, WTA: US_OPEN },
};

export function Trophy({ slam, tour, size }: { slam: Slam; tour: Tour; size: number }) {
  const [file, width] = CUPS[slam][tour];
  // eslint-disable-next-line @next/next/no-img-element -- a drawing, so there is nothing to optimise
  return <img src={`/trophies/${file}.svg`} alt="" width={Math.round((size * width) / 120)} height={size} />;
}
