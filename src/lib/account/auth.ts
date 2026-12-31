import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { anonymous, magicLink } from "better-auth/plugins";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { SITE_URL } from "@/lib/site";
import { signClaim } from "./claim";
import { sendSignInEmail } from "./email";
import { moveGuest } from "./merge";

const DAY = 60 * 60 * 24;

export const LINK_MINUTES = 15;

const google = () =>
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET }
    : undefined;

/** False on a copy of the site without a database or a secret. Picks then stay in the browser. */
export const accountsReady = () => Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET);

/** The ways to sign in that this copy of the site is set up for. */
export const signInOptions = () => ({
  google: accountsReady() && Boolean(google()),
  // Without an email key, a local copy prints the link in the terminal instead.
  email: accountsReady() && (Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM) || process.env.NODE_ENV !== "production"),
});

function create() {
  return betterAuth({
    baseURL: SITE_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db(), {
      provider: "pg",
      schema: {
        user: schema.users,
        session: schema.sessions,
        account: schema.accounts,
        verification: schema.verifications,
        rateLimit: schema.rateLimits,
      },
    }),
    // A guest's streak lives as long as this cookie, and it renews on every day they pick or follow.
    session: { expiresIn: 90 * DAY, updateAge: DAY },
    rateLimit: { storage: "database" },
    socialProviders: { google: google() },
    // Both ways in prove the address, so one fan can use either and keep one account.
    account: { accountLinking: { enabled: true, trustedProviders: ["google"] } },
    plugins: [
      anonymous({
        onLinkAccount: async ({ anonymousUser, newUser }) => {
          await moveGuest(anonymousUser.user.id, newUser.user.id);
        },
      }),
      magicLink({
        expiresIn: LINK_MINUTES * 60,
        storeToken: "hashed",
        sendMagicLink: async ({ email, token }, ctx) => {
          const session = ctx?.headers ? await auth().api.getSession({ headers: ctx.headers }) : null;
          const url = new URL("/sign-in/confirm", SITE_URL);
          url.searchParams.set("token", token);
          // Mail apps often open links in another browser, where the guest's cookie is missing.
          if (session?.user.isAnonymous) url.searchParams.set("guest", signClaim(session.user.id, email));
          await sendSignInEmail(email, url.toString());
        },
      }),
      nextCookies(),
    ],
  });
}

let instance: ReturnType<typeof create> | undefined;

/** Made on first use, so the site builds without a database. */
export const auth = () => (instance ??= create());
