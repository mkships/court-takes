import { myPicks, myReasons } from "@/lib/takes/server";
import { AdoptTakes } from "./AdoptTakes";

/** Brings the visitor's saved picks to the page. Draws nothing, and needs Suspense around it. */
export async function SavedTakes({ matchIds }: { matchIds: string[] }) {
  const [picks, reasons] = await Promise.all([myPicks(matchIds), myReasons(matchIds)]);
  return <AdoptTakes matchIds={matchIds} picks={picks} reasons={reasons} />;
}
