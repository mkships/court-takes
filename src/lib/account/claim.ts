import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * A claim says "the guest with this id asked for a link to this address". It goes in the
 * sign-in email, so the guest's picks can follow them into another browser.
 */
function mark(guestId: string, email: string) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not set.");
  return createHmac("sha256", secret).update(JSON.stringify(["guest-claim", guestId, email.toLowerCase()])).digest("base64url");
}

export const signClaim = (guestId: string, email: string) => `${guestId}.${mark(guestId, email)}`;

/** The guest's id, or undefined if the claim was changed or was made for another address. */
export function readClaim(claim: string, email: string): string | undefined {
  const cut = claim.lastIndexOf(".");
  if (cut < 1) return undefined;
  const guestId = claim.slice(0, cut);
  const given = Buffer.from(claim.slice(cut + 1));
  const expected = Buffer.from(mark(guestId, email));
  return given.length === expected.length && timingSafeEqual(given, expected) ? guestId : undefined;
}
