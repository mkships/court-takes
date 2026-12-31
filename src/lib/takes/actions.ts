"use server";

import { z } from "zod";
import { accountsReady } from "@/lib/account/auth";
import { fanIdOrGuest } from "@/lib/account/session";
import { pickable, writePick, type SaveResult } from "./save";

const input = z.object({ matchId: z.string().min(1).max(200), side: z.enum(["a", "b"]).nullable() });

/** Saves a pick for anyone, signed in or not. A null side takes the pick back. */
export async function savePick(matchId: string, side: "a" | "b" | null): Promise<SaveResult> {
  const parsed = input.safeParse({ matchId, side });
  if (!parsed.success || !accountsReady()) return { ok: false, reason: "unavailable" };
  // Checked first, so a pick that cannot count never makes a guest.
  const allowed = await pickable(parsed.data.matchId);
  if (!allowed.ok) return allowed;
  return writePick(await fanIdOrGuest(), parsed.data.matchId, parsed.data.side);
}
