/**
 * Runs before each build on Vercel (vercel.json). On the live site it brings the tables up to
 * date and loads the players and ratings, so a change to either goes out with the code that needs it.
 */
import { execFileSync } from "node:child_process";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

if (process.env.VERCEL_ENV !== "production") console.log("Not the live site, so the database is left alone.");
else if (!url) console.log("No DATABASE_URL, so there is no database to set up.");
else
  for (const script of ["db:migrate", "db:load"])
    execFileSync("npm", ["run", script], { stdio: "inherit", env: { ...process.env, DATABASE_URL: url } });
