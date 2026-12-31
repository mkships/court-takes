"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { users } from "@/db/schema";
import { auth } from "./auth";
import { readClaim } from "./claim";
import { fanNameProblem } from "./fan-name";
import { moveGuest } from "./merge";
import { saveProfile } from "./profile";

async function accountId() {
  const session = await auth().api.getSession({ headers: await headers() });
  if (!session || session.user.isAnonymous) redirect("/sign-in");
  return session.user.id;
}

/** Uses up the emailed link. A button calls this, because mail scanners open links by themselves. */
export async function confirmLink(form: FormData) {
  const token = String(form.get("token") ?? "");
  const claim = String(form.get("guest") ?? "");
  let user: { id: string; email: string };
  try {
    ({ user } = await auth().api.magicLinkVerify({ query: { token }, headers: await headers() }));
  } catch (error) {
    // An old or used link answers with a redirect. Anything else is a real fault.
    if ((error as { statusCode?: number }).statusCode !== 302) throw error;
    redirect("/sign-in?problem=link");
  }
  const guestId = claim && readClaim(claim, user.email);
  if (guestId) await moveGuest(guestId, user.id);
  redirect("/welcome");
}

export interface ProfileState {
  problem?: string;
  saved?: boolean;
}

export async function updateProfile(_: ProfileState, form: FormData): Promise<ProfileState> {
  const id = await accountId();
  const fanName = String(form.get("fanName") ?? "").trim();
  const problem = fanNameProblem(fanName) ?? (await saveProfile(id, fanName, form.get("onLeaderboard") === "on"));
  if (problem) return { problem };
  if (form.get("next") === "leaderboard") redirect("/leaderboard");
  return { saved: true };
}

export async function signOut() {
  await auth().api.signOut({ headers: await headers() });
  redirect("/");
}

/** Picks, follows, profile and sessions go with the user. */
export async function deleteAccount() {
  const id = await accountId();
  await auth().api.signOut({ headers: await headers() });
  await db().delete(users).where(eq(users.id, id));
  redirect("/");
}
