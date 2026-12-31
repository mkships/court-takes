import { myPicks } from "@/lib/takes/server";
import { AdoptTakes } from "./AdoptTakes";

/** Brings the visitor's saved picks to the page. Draws nothing, and needs Suspense around it. */
export async function SavedTakes({ matchIds }: { matchIds: string[] }) {
  return <AdoptTakes matchIds={matchIds} saved={await myPicks(matchIds)} />;
}
