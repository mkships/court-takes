"use server";

import { z } from "zod";
import { accountsReady } from "@/lib/account/auth";
import { fanIdOrGuest } from "@/lib/account/session";
import { loadMatchups } from "./players";
import { writeCall } from "./save";

const input = z.object({ a: z.string().max(60), b: z.string().max(60), surface: z.enum(["hard", "clay", "grass"]), bestOf: z.union([z.literal(3), z.literal(5)]), take: z.enum(["a", "b"]) });

/** Saves who a fan called, for anyone, signed in or not. `a` and `b` are era ids. The page never waits for it. */
export async function saveCall(call: z.input<typeof input>) {
  const parsed = input.safeParse(call);
  if (!parsed.success || !accountsReady()) return;
  const { a, b, ...rest } = parsed.data;
  const { find } = await loadMatchups(a, b);
  const [first, second] = [find(a), find(b)];
  // Checked first, so a call that can't be kept never makes a guest.
  if (!first || !second || a === b || first.player.tour !== second.player.tour) return;
  await writeCall(await fanIdOrGuest(), { a: first, b: second, ...rest });
}
