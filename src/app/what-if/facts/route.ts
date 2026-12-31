import type { NextRequest } from "next/server";
import { factsFor } from "@/lib/what-if/facts";

const ID = /^(atp|wta)-[\w-]{1,30}$/;

/** What two players really did, for "Why Federer wins this". Null while the past results are loading. */
export async function GET(request: NextRequest) {
  const [a, b] = ["a", "b"].map((k) => request.nextUrl.searchParams.get(k) ?? "");
  if (!ID.test(a) || !ID.test(b) || a.slice(0, 3) !== b.slice(0, 3)) return Response.json({ error: "a and b must be players of one tour" }, { status: 400 });
  return Response.json(await factsFor(a.startsWith("atp") ? "ATP" : "WTA", a, b), { headers: { "Cache-Control": "public, max-age=3600" } });
}
