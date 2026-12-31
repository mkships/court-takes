import type { NextRequest } from "next/server";
import { searchPlayers } from "@/lib/what-if/players";

/** The player search in the What If picker. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tour = searchParams.get("tour");
  if (tour !== "ATP" && tour !== "WTA") return Response.json({ error: "tour must be ATP or WTA" }, { status: 400 });
  return Response.json(await searchPlayers(tour, (searchParams.get("q") ?? "").slice(0, 60)), {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
