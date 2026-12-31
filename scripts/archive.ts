import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ServePoints } from "../src/lib/preview/stats.ts";
import type { Surface, Tour } from "../src/lib/types.ts";

/** One tour-level singles match from the archive, in the order it was played. */
export interface ArchiveMatch {
  tour: Tour;
  tournamentId: string;
  tournament: string;
  /** The tournament's first day, YYYY-MM-DD. The archive has no match dates. */
  date: string;
  surface: Surface | null;
  level: string;
  round: string;
  bestOf: number;
  winner: ArchivePlayer;
  loser: ArchivePlayer;
  score: string;
  walkover: boolean;
  season: number;
  /** Service points played and won by both players together, where they were recorded. */
  serve?: { played: number; won: number };
  /** The same for each player. */
  served?: { winner: ServePoints; loser: ServePoints };
}

export interface ArchivePlayer {
  id: string;
  name: string;
  country: string;
  seed?: number;
  rank?: number;
}

const ROUNDS = ["R128", "R64", "R32", "ER", "RR", "R16", "QF", "SF", "BR", "F"];
const SURFACES = new Set(["hard", "clay", "grass"]);
/** Next Gen Finals play to different rules. */
const SKIPPED = /next ?gen/i;
/** ITF prize-money codes, juniors and exhibitions sit in the older women's files. */
const TOUR_LEVEL: Record<Tour, RegExp> = { ATP: /^(G|M|A|F|O|D)$/, WTA: /^(G|PM|P|I|F|O|D|W|T[1-5])$/ };

function parseLine(line: string) {
  if (!line.includes('"')) return line.split(",");
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (const c of line) {
    if (c === '"') quoted = !quoted;
    else if (c === "," && !quoted) {
      cells.push(cell);
      cell = "";
    } else cell += c;
  }
  return [...cells, cell];
}

/** The rows of a results file. Each one looks up a column by name. */
export function readRows(path: string): ((key: string) => string)[] {
  const [header, ...lines] = readFileSync(path, "utf8").replace(/^\uFEFF/, "").trimEnd().split(/\r?\n/);
  const column = new Map(parseLine(header).map((key, i) => [key, i]));
  return lines.map((line) => {
    const cells = parseLine(line);
    return (key) => (cells[column.get(key) ?? -1] ?? "").trim();
  });
}

export const isoDay = (day: string) => `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}`;

/** `order` places a match within its tournament. */
export type OrderedMatch = ArchiveMatch & { order: number };

/** Turns a row into a match, or nothing if it is not a tour-level one. `level` is in the archive's letters. */
export function toMatch(get: (key: string) => string, tour: Tour, season: number, level: string): OrderedMatch | undefined {
  if (!TOUR_LEVEL[tour].test(level) || SKIPPED.test(get("tourney_name")) || !get("winner_id") || !get("loser_id")) return;
  const surface = get("surface").toLowerCase();
  const score = get("score");
  const number = (key: string) => Number(get(key)) || 0;
  const points = (side: string): ServePoints => ({ played: number(`${side}_svpt`), won: number(`${side}_1stWon`) + number(`${side}_2ndWon`) });
  const served = { winner: points("w"), loser: points("l") };
  const player = (side: string): ArchivePlayer => ({
    id: `${tour.toLowerCase()}-${get(`${side}_id`)}`,
    name: get(`${side}_name`),
    country: get(`${side}_ioc`),
    seed: Number(get(`${side}_seed`)) || undefined,
    rank: Number(get(`${side}_rank`)) || undefined,
  });
  return {
    tour,
    tournamentId: get("tourney_id"),
    tournament: get("tourney_name"),
    date: isoDay(get("tourney_date")),
    surface: SURFACES.has(surface) ? (surface as Surface) : null,
    level,
    round: get("round"),
    bestOf: Number(get("best_of")) || 3,
    winner: player("winner"),
    loser: player("loser"),
    score,
    season,
    serve: served.winner.played + served.loser.played ? { played: served.winner.played + served.loser.played, won: served.winner.won + served.loser.won } : undefined,
    served: served.winner.played && served.loser.played ? served : undefined,
    walkover: /W\/?O|walkover/i.test(score),
    order: ROUNDS.indexOf(get("round")) * 10000 + Number(get("match_num")),
  };
}

export const inOrder = (x: OrderedMatch, y: OrderedMatch) =>
  x.date.localeCompare(y.date) || x.tournamentId.localeCompare(y.tournamentId) || x.order - y.order;

/** Reads every tour-level match of the Open era for one tour. `folder` is a copy of the archive. */
export function readArchive(folder: string, tour: Tour): ArchiveMatch[] {
  const name = tour.toLowerCase();
  const files = readdirSync(join(folder, name)).filter((f) => new RegExp(`^${name}_matches_\\d{4}\\.csv$`).test(f) && f.slice(12, 16) >= "1968");
  if (!files.length) throw new Error(`No ${name}_matches_YYYY.csv files in ${join(folder, name)}`);
  return files
    .flatMap((file) => readRows(join(folder, name, file)).map((get) => toMatch(get, tour, Number(file.slice(12, 16)), get("tourney_level"))))
    .filter((m) => m !== undefined)
    .sort(inOrder);
}

export interface Biography {
  first: string;
  last: string;
  country: string;
  bornOn: string | null;
}

/** Every player in the archive's own list, by our id. */
export function readPlayers(folder: string, tour: Tour): Map<string, Biography> {
  const name = tour.toLowerCase();
  const [header, ...lines] = readFileSync(join(folder, name, `${name}_players.csv`), "utf8").trimEnd().split(/\r?\n/);
  const keys = parseLine(header);
  const at = (key: string) => keys.indexOf(key);
  return new Map(
    lines.map((line) => {
      const cells = parseLine(line);
      const born = cells[at("dob")] ?? "";
      const bornOn = /^\d{8}$/.test(born) && !born.endsWith("00") ? `${born.slice(0, 4)}-${born.slice(4, 6)}-${born.slice(6, 8)}` : null;
      return [`${name}-${cells[at("player_id")]}`, { first: cells[at("name_first")], last: cells[at("name_last")], country: cells[at("ioc")], bornOn }];
    }),
  );
}
