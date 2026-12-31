import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

let client: NodePgDatabase<typeof schema> | undefined;

/** Connects on first use, so pages that need no data build and run without a database. */
export function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  return (client ??= drizzle(url, { schema }));
}
