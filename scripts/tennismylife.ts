import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { Tour } from "../src/lib/types.ts";
import { inOrder, isoDay, readRows, toMatch, type ArchiveMatch, type Biography, type OrderedMatch } from "./archive.ts";
import { plain } from "./names.ts";

/**
 * Results from stats.tennismylife.org, for the weeks after the archive ends. The columns are
 * the archive's, with three differences: some levels have other names, the date is the
 * match's own day, and the player ids are the ATP's codes or, for some women, other numbers.
 */
const LEVELS: Record<Tour, Record<string, string>> = {
  ATP: { "250": "A", "500": "A" },
  WTA: { "1000": "PM", "500": "P", "250": "I", A: "I" },
};
/** Country codes that differ from the Olympic ones the archive uses. */
const COUNTRIES: Record<string, string> = { PRT: "POR", SVN: "SLO" };
const DAY = 86_400_000;
/** Ages in the files put a birthday up to nine days off. */
const BIRTHDAY_MARGIN = 10;

type Row = (key: string) => string;

/** Spacing and punctuation vary: Soonwoo Kwon and Soon Woo Kwon, O'Connell and OConnell. */
const compact = (name: string) => plain(name).replaceAll(" ", "");
const wordsOf = (name: string) => plain(name).split(" ").filter((w) => w.length > 1);

/** `folder` holds YYYY.csv and YYYY_wta.csv. Returns the matches of tournaments that began after the archive's last one. */
export function readRecent(folder: string, tour: Tour, archive: ArchiveMatch[], people: Map<string, Biography>) {
  const files = readdirSync(folder).filter((f) => (tour === "ATP" ? /^\d{4}\.csv$/ : /^\d{4}_wta\.csv$/).test(f));
  if (!files.length) throw new Error(`No TennisMyLife files for ${tour} in ${folder}`);
  const rows = files.flatMap((file) => readRows(join(folder, file)).map((get) => ({ get, season: Number(file.slice(0, 4)) })));

  const starts = new Map<string, string>();
  for (const { get } of rows) {
    const [id, day] = [get("tourney_id"), isoDay(get("tourney_date"))];
    if (day < (starts.get(id) ?? "9")) starts.set(id, day);
  }

  const { idOf, unknown } = matchPlayers(rows.map((r) => r.get), tour, archive, people);
  const archiveEnds = archive.at(-1)!.date;
  // Some nationalities in these files are out of date, so the archive's come first.
  const countries = new Map([...people].map(([id, p]) => [id, p.country]));
  for (const m of archive) for (const p of [m.winner, m.loser]) countries.set(p.id, p.country);
  const matches: OrderedMatch[] = [];
  for (const { get, season } of rows) {
    const date = starts.get(get("tourney_id"))!;
    if (date <= archiveEnds) continue;
    const level = get("tourney_level");
    const match = toMatch(get, tour, season, LEVELS[tour][level] ?? level);
    if (!match) continue;
    for (const side of ["winner", "loser"] as const) {
      const player = match[side];
      player.id = idOf(get, side);
      player.country = countries.get(player.id) || (COUNTRIES[player.country] ?? player.country);
    }
    // Group matches share a round, so their own days put them in order.
    match.order += ((Date.parse(match.date) - Date.parse(date)) / DAY) * 100;
    matches.push({ ...match, date });
  }
  if (!matches.length) throw new Error(`The TennisMyLife files have no ${tour} matches after ${archiveEnds}`);
  return { matches: matches.sort(inOrder) as ArchiveMatch[], unknown };
}

/**
 * Finds our id for each player: from the name in recent archive matches, then from matches
 * that both sources have, then from the name and birthday in the archive's player list.
 */
export function matchPlayers(rows: Row[], tour: Tour, archive: ArchiveMatch[], people: Map<string, Biography>) {
  const prefix = tour.toLowerCase();
  const seasons = new Set(rows.map((get) => Number(get("tourney_date").slice(0, 4))));
  const byName = new Map<string, Set<string>>();
  const byMatch = new Map<string, Set<string>>();
  const add = (map: Map<string, Set<string>>, key: string, id: string) => map.set(key, (map.get(key) ?? new Set()).add(id));
  // One player's name, the round and the exact score point to the other player, however that name is spelled.
  const matchKey = (year: string | number, round: string, score: string, side: string, opponent: string) =>
    [year, round, score.replace(/\s/g, ""), side, compact(opponent)].join("|");

  const latest = archive.at(-1)!.season;
  for (const m of archive) {
    if (m.season > latest - 5) for (const p of [m.winner, m.loser]) add(byName, compact(p.name), p.id);
    if (!seasons.has(m.season) || m.walkover) continue;
    add(byMatch, matchKey(m.season, m.round, m.score, "winner", m.loser.name), m.winner.id);
    add(byMatch, matchKey(m.season, m.round, m.score, "loser", m.winner.name), m.loser.id);
  }
  const votes = new Map<string, Map<string, number>>();
  for (const get of rows) {
    for (const [side, other] of [["winner", "loser"], ["loser", "winner"]]) {
      const found = byMatch.get(matchKey(get("tourney_date").slice(0, 4), get("round"), get("score"), side, get(`${other}_name`)));
      if (found?.size !== 1) continue;
      const count = votes.get(get(`${side}_id`)) ?? new Map<string, number>();
      const [id] = found;
      votes.set(get(`${side}_id`), count.set(id, (count.get(id) ?? 0) + 1));
    }
  }

  const known = new Map<string, string>();
  const unknown: string[] = [];
  function find(get: Row, side: string): string {
    const [theirs, name, country] = [get(`${side}_id`), get(`${side}_name`), get(`${side}_ioc`)];
    const nameOf = (id: string) => `${people.get(id)?.first} ${people.get(id)?.last}`;

    const recent = byName.get(compact(name));
    if (recent?.size === 1) return [...recent][0];
    const same = `${prefix}-${theirs}`;
    if (people.has(same) && compact(nameOf(same)) === compact(name)) return same;

    // One shared score can be a coincidence, so the matches have to agree and share part of the name.
    const [first, second] = [...(votes.get(theirs) ?? [])].sort((a, b) => b[1] - a[1]);
    const words = wordsOf(name);
    if (first && first[1] > 2 * (second?.[1] ?? 0) && wordsOf(nameOf(first[0])).some((w) => words.includes(w))) return first[0];

    const age = Number(get(`${side}_age`));
    const born = age ? Date.parse(isoDay(get("tourney_date"))) - age * 365.25 * DAY : null;
    const sameBirthday: string[] = [];
    const sameCountry: string[] = [];
    const nameOnly: string[] = [];
    for (const [id, p] of people) {
      const equal = compact(nameOf(id)) === compact(name);
      if (born && p.bornOn) {
        if (Math.abs(Date.parse(p.bornOn) - born) >= BIRTHDAY_MARGIN * DAY) continue;
        // With a birthday and a country to go on, one name can be a shorter form of the other.
        const theirWords = wordsOf(nameOf(id));
        const shorter = words.length > 1 && theirWords.length > 1 && (words.every((w) => theirWords.includes(w)) || theirWords.every((w) => words.includes(w)));
        if (equal || (shorter && p.country === country)) sameBirthday.push(id);
      } else if (equal) (p.country === country ? sameCountry : nameOnly).push(id);
    }
    // The player list has some people twice, and either entry will do. A name alone must be the only one.
    const found = sameBirthday[0] ?? sameCountry[0] ?? (nameOnly.length === 1 ? nameOnly[0] : undefined);
    if (found) return found;

    unknown.push(name);
    return `${prefix}-tml-${theirs}`;
  }

  return {
    unknown,
    idOf(get: Row, side: "winner" | "loser") {
      const theirs = get(`${side}_id`);
      if (!known.has(theirs)) known.set(theirs, find(get, side));
      return known.get(theirs)!;
    },
  };
}
