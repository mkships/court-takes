/**
 * Writes src/data/practice-day.json: a past round that fans can pick as if it were today,
 * and src/data/practice-previews.json: the preview of each of its matches.
 * Every chance and reason uses only what was known before the round began.
 *
 *   npm run practice -- <archive folder>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { chooseEight, type Candidate } from "../src/lib/daily-eight.ts";
import { asPercent, winChance, type PlayerRatings } from "../src/lib/elo.ts";
import { checkTake } from "../src/lib/preview/check.ts";
import { buildFacts } from "../src/lib/preview/facts.ts";
import { plainTake } from "../src/lib/preview/plain.ts";
import { buildStats } from "../src/lib/preview/stats.ts";
import type { AiReason } from "../src/lib/takes/reasons.ts";
import type { PlayerRow } from "../src/lib/ratings.ts";
import type { BestOf, MatchPlayer, Outcome, Side, Surface, Tour } from "../src/lib/types.ts";
import type { ArchiveMatch, ArchivePlayer } from "../src/lib/results/archive.ts";
import { readArchive } from "./files.ts";
import { replay } from "./history.ts";

const folder = process.argv[2];
if (!folder) throw new Error("Usage: npm run practice -- <archive folder>");

const TOURNAMENT = "Australian Open";
const SEASON = 2026;
const ROUND = "R32";
/** The archive only has the event's first day, so these two are set by hand. */
const DAY = "2026-01-23";
const LAST_RESULT = "2026-01-22";
const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const word = (n: number) => NUMBERS[n] ?? String(n);

const people = new Map((JSON.parse(readFileSync("src/data/players.json", "utf8")) as PlayerRow[]).map((p) => [p.id, p]));

function player(p: ArchivePlayer): MatchPlayer {
  const row = people.get(p.id)!;
  return { id: p.id, name: row.name, short: row.short, country: row.country ?? undefined, seed: p.seed };
}

function outcome(m: ArchiveMatch, winner: Side): Outcome {
  if (m.walkover) return { kind: "walkover", winner };
  const sets = m.score.match(/\d+-\d+(\(\d+\))?/g) ?? [];
  const score = sets.filter((s) => s !== "0-0").join(", ").replace(/-/g, "–");
  if (!/RET|DEF/i.test(m.score)) return { kind: "completed", winner, score };
  const setsCompleted = sets.filter((s) => {
    const [x, y] = s.split(/[-(]/).map(Number);
    return Math.max(x, y) >= 6 && (Math.abs(x - y) >= 2 || Math.max(x, y) === 7);
  }).length;
  return { kind: "retired", winner, score, setsCompleted };
}

/** The strongest true sentence about a match. The kinds already used count against a repeat. */
function reason(m: ArchiveMatch, past: ArchiveMatch[], a: MatchPlayer, b: MatchPlayer, ra: PlayerRatings, rb: PlayerRatings, ranks: Candidate["ranks"], chanceA: number, used: Map<string, number>) {
  const surface = m.surface!;
  const options: { kind: string; weight: number; text: string; says: AiReason[] }[] = [];
  // `says` is what the sentence gives for the favourite. Without one it is the ratings alone.
  const add = (kind: string, weight: number, text: string, says?: AiReason | false) => options.push({ kind, weight: weight - (used.get(kind) ?? 0) * 1.5, text, says: says ? [says] : [] });
  const [fav, dog, favRank, dogRank, chance] = chanceA >= 50 ? [a, b, ranks[0], ranks[1], chanceA] : [b, a, ranks[1], ranks[0], 100 - chanceA];
  const played = (id: string) => past.filter((x) => !x.walkover && (x.winner.id === id || x.loser.id === id));
  const winsOf = (list: ArchiveMatch[], id: string) => list.filter((x) => x.winner.id === id).length;

  const meetings = played(a.id).filter((x) => x.winner.id === b.id || x.loser.id === b.id);
  const favWins = winsOf(meetings, fav.id);
  const dogWins = meetings.length - favWins;
  if (meetings.length >= 2) {
    const [ahead, behind, w, l] = favWins >= dogWins ? [fav, dog, favWins, dogWins] : [dog, fav, dogWins, favWins];
    if (!l) add("meetings", w >= 3 ? 9 : 7, `${ahead.short} has won ${w === 2 ? "both" : `all ${word(w)}`} of their meetings${ahead === dog ? `, but ${fav.short} has the better rating` : ""}.`, ahead === fav && "history");
    else if (w - l >= 2) add("meetings", 7, `${ahead.short} leads ${behind.short} ${w}–${l} in their meetings.`, ahead === fav && "history");
    else add("meetings", 4, w === l ? `Their meetings stand at ${w}–${l}.` : `${ahead.short} has a narrow ${w}–${l} lead in their meetings.`, ahead === fav && w > l && "history");
  } else if (meetings.length === 1 && dogWins) add("upset", 5, `${dog.short} won their only meeting. CourtTake AI still prefers ${fav.short}.`);
  else if (meetings.length === 1) add("met", 3, `${fav.short} won their only meeting.`, "history");

  if (favRank && dogRank && favRank > dogRank + 2) add("ranking", 7, `${fav.short} is ranked ${favRank} to ${dog.short}’s ${dogRank}, ${chance <= 51 ? "yet their ratings are level" : "but has the better rating"}.`);

  for (const [p, isFav] of [[fav, true], [dog, false]] as const) {
    const here = played(p.id).filter((x) => x.tournament === TOURNAMENT && x.season >= SEASON - 5 && x.season < SEASON);
    const w = winsOf(here, p.id);
    if (here.length >= 12 && w / here.length >= 0.75) add("event", isFav ? 8 : 6, `${p.short} won ${w} of ${here.length} matches here in the last five years.`, isFav && "record");
  }

  const last = (id: string) => winsOf(played(id).slice(-10), id);
  const [favForm, dogForm] = [last(fav.id), last(dog.id)];
  if (favForm - dogForm >= 3) add("form", 6, `${fav.short} has won ${favForm === 10 ? "all" : word(favForm)} of the last ten, ${dog.short} ${word(dogForm)}.`, "form");
  if (dogForm - favForm >= 3) add("form", 6, `${dog.short} is in better form, with ${word(dogForm)} wins in the last ten to ${fav.short}’s ${word(favForm)}.`);

  const gap = (k: "overall" | Surface) => (fav === a ? ra[k].elo - rb[k].elo : rb[k].elo - ra[k].elo);
  if (gap(surface) - gap("overall") > 60) add("surface", 5, `${fav.short}’s lead is bigger on ${surface} courts than overall.`, "surface");
  if (gap("overall") - gap(surface) > 60) add("surface", 5, `${dog.short} is closer on ${surface} courts than overall.`);

  if (chance <= 54) add("close", 6, `Almost level on rating, so this could go either way.`);
  else if (chance >= 80) add("gap", 5, `${fav.short} rates far higher, on ${surface} courts and overall.`);
  else add("gap", 2, `${fav.short} has the better rating on ${surface} courts and overall.`);

  const best = options.sort((x, y) => y.weight - x.weight)[0];
  used.set(best.kind, (used.get(best.kind) ?? 0) + 1);
  return { why: best.text[0].toUpperCase() + best.text.slice(1), says: best.says };
}

const candidates: (Candidate & { source: ArchiveMatch; before: [PlayerRatings, PlayerRatings]; past: ArchiveMatch[] })[] = [];
for (const tour of ["ATP", "WTA"] as Tour[]) {
  const matches = readArchive(folder, tour);
  const isToday = (m: ArchiveMatch) => m.tournament === TOURNAMENT && m.season === SEASON && m.round === ROUND;
  const past = matches.slice(0, matches.findIndex(isToday));
  replay(matches, {
    before(m, winner, loser) {
      if (!isToday(m)) return;
      // Lower archive number first, so the order gives nothing away.
      const number = (p: ArchivePlayer) => Number(p.id.split("-")[1]);
      const flip = number(m.winner) > number(m.loser);
      const [pa, pb] = flip ? [m.loser, m.winner] : [m.winner, m.loser];
      const before = structuredClone(flip ? [loser, winner] : [winner, loser]) as [PlayerRatings, PlayerRatings];
      const bestOf = m.bestOf as BestOf;
      candidates.push({
        source: m, before, past, ranks: [pa.rank, pb.rank],
        match: {
          id: `${tour.toLowerCase()}-${m.tournamentId}-${ROUND}-${number(pa)}-${number(pb)}`,
          tour, round: "Round 3", bestOf, a: player(pa), b: player(pb),
          chanceA: asPercent(winChance(...before, { tour, surface: m.surface!, bestOf })),
          why: "", outcome: outcome(m, flip ? "b" : "a"),
        },
      });
    },
  });
}

// An initial is only needed when both players with the surname are still in the draw.
const drawn = candidates.flatMap(({ match }) => [match.a, match.b]);
const surname = (short: string) => short.replace(/^\p{L}\. /u, "");
for (const p of drawn) if (drawn.filter((q) => surname(q.short) === surname(p.short)).length === 1) p.short = surname(p.short);

const eight = chooseEight(candidates);
const used = new Map<string, number>();
const inOrder = [...eight.map((e) => candidates.find((c) => c.match === e)!), ...candidates.filter((c) => !eight.includes(c.match))];
for (const c of inOrder) Object.assign(c.match, reason(c.source, c.past, c.match.a, c.match.b, ...c.before, c.ranks, c.match.chanceA, used));

const [{ source }] = candidates;
const day = {
  id: `practice-${SEASON}-australian-open-r3`,
  practice: true,
  event: { name: TOURNAMENT, city: "Melbourne", surface: source.surface, round: "Round 3" },
  season: SEASON,
  eight: eight.map((m) => m.id),
  matches: inOrder.map((c) => {
    const { a, b } = c.match;
    const wins = (p: MatchPlayer, over: MatchPlayer) => c.past.filter((x) => !x.walkover && x.winner.id === p.id && x.loser.id === over.id).length;
    return { ...c.match, rankA: c.ranks[0], rankB: c.ranks[1], winsA: wins(a, b), winsB: wins(b, a) };
  }),
};
const previews = inOrder.map(({ match: m, source, ranks, before, past }) => {
  const stats = buildStats(
    {
      matchId: m.id, tour: m.tour, event: TOURNAMENT, round: m.round, surface: source.surface!, bestOf: m.bestOf, day: DAY,
      a: { ...m.a, rank: ranks[0] }, b: { ...m.b, rank: ranks[1] },
    },
    { a: before[0], b: before[1] },
    past.map((x) => ({ ...x, event: x.tournament, winner: x.winner.id, loser: x.loser.id })).filter((x) => [x.winner, x.loser].some((id) => id === m.a.id || id === m.b.id)),
    LAST_RESULT,
  );
  const take = plainTake(stats, buildFacts(stats));
  const wrong = checkTake(take, stats, buildFacts(stats));
  if (wrong.length) throw new Error(`${m.id}: ${wrong.join("; ")}`);
  return { stats, take };
});
writeFileSync("src/data/practice-previews.json", `[\n${previews.map((p) => JSON.stringify(p)).join(",\n")}\n]\n`);
writeFileSync("src/data/practice-day.json", `${JSON.stringify(day, null, 1)}\n`);
for (const { match: m } of inOrder) console.log(eight.includes(m) ? "*" : " ", m.tour, m.a.short, m.chanceA, "v", m.b.short, "|", m.why, "|", JSON.stringify(m.outcome));
