/** Reads copies of the results files from folders on this computer. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { inOrder, parsePlayers, parseSeason, type ArchiveMatch, type Biography, type OrderedMatch } from "../src/lib/results/archive.ts";
import { parseRecent } from "../src/lib/results/tennismylife.ts";
import type { Tour } from "../src/lib/types.ts";

/** Every tour-level match of the Open era for one tour. `folder` is a copy of the archive. */
export function readArchive(folder: string, tour: Tour): ArchiveMatch[] {
  const name = tour.toLowerCase();
  const files = readdirSync(join(folder, name)).filter((f) => new RegExp(`^${name}_matches_\\d{4}\\.csv$`).test(f) && f.slice(12, 16) >= "1968");
  if (!files.length) throw new Error(`No ${name}_matches_YYYY.csv files in ${join(folder, name)}`);
  return files.flatMap((file) => parseSeason(readFileSync(join(folder, name, file), "utf8"), tour, Number(file.slice(12, 16))) as OrderedMatch[]).sort(inOrder);
}

export const readPlayers = (folder: string, tour: Tour) => parsePlayers(readFileSync(join(folder, tour.toLowerCase(), `${tour.toLowerCase()}_players.csv`), "utf8"), tour);

/** `folder` holds YYYY.csv and YYYY_wta.csv from TennisMyLife. */
export function readRecent(folder: string, tour: Tour, archive: ArchiveMatch[], people: Map<string, Biography>) {
  const files = readdirSync(folder).filter((f) => (tour === "ATP" ? /^\d{4}\.csv$/ : /^\d{4}_wta\.csv$/).test(f));
  if (!files.length) throw new Error(`No TennisMyLife files for ${tour} in ${folder}`);
  return parseRecent(files.map((file) => ({ season: Number(file.slice(0, 4)), text: readFileSync(join(folder, file), "utf8") })), tour, archive, people);
}
