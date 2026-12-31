"use server";

import { z } from "zod";
import { accountsReady } from "@/lib/account/auth";
import { fanIdOrGuest } from "@/lib/account/session";
import { findPlayers, playerExists, writeFollow, type PlayerChoice } from "./server";

/** Follows or unfollows for anyone, signed in or not. False means it was not saved. */
export async function setFollow(playerId: string, on: boolean): Promise<boolean> {
  const parsed = z.object({ playerId: z.string().max(100), on: z.boolean() }).safeParse({ playerId, on });
  if (!parsed.success || !accountsReady() || !(await playerExists(playerId))) return false;
  return writeFollow(await fanIdOrGuest(), playerId, on);
}

export async function searchPlayers(query: string): Promise<PlayerChoice[]> {
  const parsed = z.string().max(80).safeParse(query);
  return parsed.success && accountsReady() ? findPlayers(parsed.data) : [];
}
