"use server";

import { z } from "zod";
import { accountsReady } from "@/lib/account/auth";
import { fanIdOrGuest } from "@/lib/account/session";
import { REASON_KEYS, type Reason } from "./reasons";
import { pickable, writePick, type SaveResult } from "./save";

const input = z.object({ matchId: z.string().min(1).max(200), side: z.enum(["a", "b"]).nullable(), reason: z.enum(REASON_KEYS).nullable() });

/**
 * Saves a pick for anyone, signed in or not. A null side takes the pick back.
 * The reason is saved with the pick each time, so leaving it out clears it.
 */
export async function savePick(matchId: string, side: "a" | "b" | null, reason: Reason | null = null): Promise<SaveResult> {
  const parsed = input.safeParse({ matchId, side, reason });
  if (!parsed.success || !accountsReady()) return { ok: false, reason: "unavailable" };
  // Checked first, so a pick that cannot count never makes a guest.
  const allowed = await pickable(parsed.data.matchId);
  if (!allowed.ok) return allowed;
  return writePick(await fanIdOrGuest(), parsed.data.matchId, parsed.data.side, parsed.data.reason);
}
