import { findPlayers } from "@/lib/follows/server";
import type { Tour } from "@/lib/types";

/** Players whose name holds the text, for the search boxes on the player and head-to-head pages. */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const tour = (["ATP", "WTA"] as Tour[]).find((t) => t === query.get("tour"));
  const players = process.env.DATABASE_URL ? await findPlayers((query.get("q") ?? "").slice(0, 80), 8, tour) : [];
  return Response.json(players, { headers: { "Cache-Control": "public, max-age=3600" } });
}
