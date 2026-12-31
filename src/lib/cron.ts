import "server-only";
import { timingSafeEqual } from "node:crypto";

/** Vercel sends CRON_SECRET with every job in vercel.json. */
export function isCron(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

/** MK saved the key on Vercel as `tennis_api_key`, and a sensitive setting can't be renamed there, so both names work. */
export const tennisApiKey = () => process.env.RAPIDAPI_KEY || process.env.tennis_api_key;
