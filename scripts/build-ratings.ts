/**
 * Calculates every rating from a copy of the match archive and the results since it ended.
 *
 *   npm run ratings -- <archive folder> <TennisMyLife folder>
 *
 * The archive is github.com/Aneeshers/tennis-sackmann-archive. The README says which
 * TennisMyLife files to download. Both stay outside this repository: only the ratings
 * worked out from them are written, to src/data.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { winChance } from "../src/lib/elo.ts";
import type { EraRow, PlayerRow, RatingRow, ServeShare } from "../src/lib/ratings.ts";
import type { Surface, Tour } from "../src/lib/types.ts";
import { readArchive, readPlayers } from "./archive.ts";
import { replay } from "./history.ts";
import { spelled } from "./names.ts";
import { readRecent } from "./tennismylife.ts";

const [folder, recentFolder] = process.argv.slice(2);
if (!folder || !recentFolder) throw new Error("Usage: npm run ratings -- <archive folder> <TennisMyLife folder>");

const KEYS = ["overall", "hard", "clay", "grass"] as const;
/** Fewer matches than this say too little about a season or a best year. */
const MIN_MATCHES = 20;
const YEAR = 364;
const round = (n: number) => Math.round(n * 10) / 10;
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

interface Point {
  date: string;
  season: number;
  won: boolean;
  elo: number[];
}

const players: PlayerRow[] = [];
const ratings: RatingRow[] = [];
const eras: EraRow[] = [];
const serve: ServeShare[] = [];
const record: Record<string, unknown>[] = [];
let asOf = "";

for (const tour of ["ATP", "WTA"] as Tour[]) {
  const archive = readArchive(folder, tour);
  const people = readPlayers(folder, tour);
  const recent = readRecent(recentFolder, tour, archive, people);
  const matches = [...archive, ...recent.matches];
  const firstRecent = recent.matches[0].date;
  const points = new Map<string, Point[]>();
  const latest = new Map<string, { name: string; country: string; rank?: number; date: string }>();
  const checks = [
    { since: "2025-01-01", matches: 0, favouritesWon: 0, expected: 0, logLoss: 0 },
    { since: firstRecent, matches: 0, favouritesWon: 0, expected: 0, logLoss: 0 },
  ];

  const now = replay(matches, {
    before(m, winner, loser) {
      for (const p of [m.winner, m.loser]) latest.set(p.id, { ...p, rank: p.rank ?? latest.get(p.id)?.rank, date: m.date });
      if (m.date < "2025" || m.walkover || !m.surface || m.level === "D" || winner.overall.matches < 20 || loser.overall.matches < 20) return;
      const chance = winChance(winner, loser, { tour, surface: m.surface, bestOf: m.bestOf === 5 ? 5 : 3 });
      for (const check of checks) {
        if (m.date < check.since) continue;
        check.matches++;
        check.favouritesWon += Number(chance > 0.5);
        check.expected += Math.max(chance, 1 - chance);
        check.logLoss -= Math.log(chance);
      }
    },
    after(m, winner, loser) {
      for (const [id, rating, won] of [[m.winner.id, winner, true], [m.loser.id, loser, false]] as const) {
        if (!points.has(id)) points.set(id, []);
        points.get(id)!.push({ date: m.date, season: m.season, won, elo: KEYS.map((k) => rating[k].elo) });
      }
    },
  });

  const lastDay = matches.at(-1)!.date;
  if (lastDay > asOf) asOf = lastDay;
  const activeSince = `${Number(lastDay.slice(0, 4)) - 1}-01-01`;
  // A season is over once its tour finals have been played. Until then it has no year-end rating.
  const lastFull = Math.max(...matches.filter((m) => m.level === "F").map((m) => m.season));
  const kept = new Set<string>();

  for (const [id, r] of now) {
    const { date, rank } = latest.get(id)!;
    if (date < activeSince || !points.has(id)) continue;
    kept.add(id);
    const row = { playerId: id, lastPlayed: date, rank: rank ?? null } as RatingRow;
    for (const k of KEYS) row[k] = { elo: round(r[k].elo), matches: r[k].matches };
    ratings.push(row);
  }

  for (const [playerId, list] of points) {
    const era = (kind: EraRow["kind"], span: Point[], elo: number[]) => {
      const wins = span.filter((p) => p.won).length;
      const season = kind === "season" ? span[0].season : null;
      kept.add(playerId);
      eras.push({
        id: `${playerId}-${season ?? "peak"}`, playerId, kind, season,
        startsOn: span[0].date, endsOn: span.at(-1)!.date, wins, losses: span.length - wins,
        overall: round(elo[0]), hard: round(elo[1]), clay: round(elo[2]), grass: round(elo[3]),
      });
    };

    // The best 52 weeks: the window with the highest average overall rating.
    let best = { average: 0, from: 0, to: 0 };
    let sum = 0;
    let from = 0;
    list.forEach((p, i) => {
      sum += p.elo[0];
      while (daysBetween(list[from].date, p.date) > YEAR) sum -= list[from++].elo[0];
      // A tournament is only complete at its last match.
      if (list[i + 1]?.date === p.date) return;
      const n = i - from + 1;
      if (n >= MIN_MATCHES && sum / n > best.average) best = { average: sum / n, from, to: i + 1 };
    });
    if (best.to) {
      const span = list.slice(best.from, best.to);
      era("peak", span, KEYS.map((_, k) => span.reduce((total, p) => total + p.elo[k], 0) / span.length));
    }
    for (const [season, span] of Map.groupBy(list, (p) => p.season)) {
      if (span.length >= MIN_MATCHES && season <= lastFull) era("season", span, span.at(-1)!.elo);
    }
  }

  for (const surface of ["hard", "clay", "grass"] as Surface[]) {
    let played = 0;
    let won = 0;
    for (const m of matches) {
      if (m.surface !== surface || !m.serve || m.season > lastFull || m.season <= lastFull - 5) continue;
      played += m.serve.played;
      won += m.serve.won;
    }
    serve.push({ tour, surface, won: Math.round((won / played) * 1000) / 1000, points: played, from: lastFull - 4, to: lastFull });
  }

  // Players in the same draw can share a surname, so those get a first initial or a full name.
  const surnames = new Map<string, string[]>();
  const person = (id: string) => {
    const bio = people.get(id);
    const name = spelled(bio ? `${bio.first} ${bio.last}`.trim() : latest.get(id)!.name);
    const words = name.split(" ");
    // Counted by name part, because the archive writes Auger-Aliassime as two words.
    let parts = bio?.last.trim().split(/[\s-]+/).length || 1;
    let from = words.length;
    while (parts > 0 && from > 1) parts -= words[--from].split("-").length;
    const last = words.slice(from).join(" ");
    return { name, last, first: words[0] };
  };
  const current = (id: string) => latest.get(id)!.date >= activeSince && (latest.get(id)!.rank ?? 9999) <= 250;
  for (const id of kept) if (current(id)) surnames.set(person(id).last, [...(surnames.get(person(id).last) ?? []), person(id).first]);
  for (const id of kept) {
    const { name, last, first } = person(id);
    const sharing = current(id) ? surnames.get(last)! : [];
    const short = sharing.length < 2 ? last : sharing.filter((f) => f[0] === first[0]).length < 2 ? `${first[0]}. ${last}` : name;
    const { country, date } = latest.get(id)!;
    // Russian and Belarusian players have competed as neutrals since March 2022.
    const neutral = /^(RUS|BLR)$/.test(country) && date >= "2022-03";
    players.push({ id, tour, name, short, country: neutral || !/^[A-Z]{3}$/.test(country) || country === "UNK" ? null : country, bornOn: people.get(id)?.bornOn ?? null });
  }

  for (const check of checks) {
    record.push({
      tour, since: check.since, matches: check.matches, "favourite won": `${((100 * check.favouritesWon) / check.matches).toFixed(1)}%`,
      "model expected": `${((100 * check.expected) / check.matches).toFixed(1)}%`, "log loss": (check.logLoss / check.matches).toFixed(4),
    });
  }
  console.log(`${tour}: ${recent.matches.length} matches from TennisMyLife since ${firstRecent}. Not in the archive's player list: ${recent.unknown.join(", ") || "nobody"}.`);
}

const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1);
const lines = (rows: unknown[]) => `[\n${rows.map((r) => JSON.stringify(r)).join(",\n")}\n]`;
mkdirSync("src/data", { recursive: true });
writeFileSync("src/data/players.json", `${lines(players.sort(byId))}\n`);
writeFileSync("src/data/ratings.json", `{"asOf":"${asOf}","players":${lines(ratings.sort((a, b) => b.overall.elo - a.overall.elo))}}\n`);
writeFileSync("src/data/eras.json", `${lines(eras.sort(byId))}\n`);
writeFileSync("src/data/serve.json", `${lines(serve)}\n`);

console.table(record);
console.table(serve);
console.log(`${players.length} players, ${ratings.length} current ratings, ${eras.length} seasons and best years, up to the week of ${asOf}.`);
