import "server-only";
import { eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { db } from "@/db";
import { fanProfiles } from "@/db/schema";
import { accountsReady, auth } from "./auth";

export interface Fan {
  id: string;
  /** Has picked or followed, but has not signed in. */
  guest: boolean;
  email?: string;
  fanName?: string;
  onLeaderboard: boolean;
}

/** Whoever is visiting, or undefined for someone new. Read once per request, inside Suspense. */
export const currentFan = cache(async (): Promise<Fan | undefined> => {
  // Not headers(): when an action has just set a new cookie, the page it redraws still gets the old
  // one there. Better Auth would find that session gone, clear the cookie, and lose the new guest.
  const cookie = (await cookies()).toString();
  // Skips the database for a visitor with no session cookie.
  if (!accountsReady() || !cookie.includes("better-auth.session_token")) return undefined;
  // A page can't renew the cookie, so it must not renew the stored session either. Actions renew both.
  const session = await auth().api.getSession({ headers: new Headers({ cookie }), query: { disableRefresh: true } });
  if (!session) return undefined;
  const { id, isAnonymous, email } = session.user;
  if (isAnonymous) return { id, guest: true, onLeaderboard: false };
  const [profile] = await db().select().from(fanProfiles).where(eq(fanProfiles.userId, id));
  return { id, guest: false, email, fanName: profile?.fanName, onLeaderboard: profile?.onLeaderboard ?? false };
});

/** For actions: the visitor's id, making them a guest if they are new. */
export async function fanIdOrGuest(): Promise<string> {
  const requestHeaders = await headers();
  const session = await auth().api.getSession({ headers: requestHeaders });
  if (session) return session.user.id;
  // Without the old cookie: a dead one makes Better Auth clear the cookie it has just set.
  const fresh = new Headers(requestHeaders);
  fresh.delete("cookie");
  return (await auth().api.signInAnonymous({ headers: fresh })).user.id;
}
