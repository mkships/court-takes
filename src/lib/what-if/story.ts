/**
 * The explanation of one simulated match, written from its own points and from the ratings behind the chance. Every
 * sentence is a fact that was counted, and none of them says how a real player plays.
 */
import type { BestOf, Side, Surface } from "../types.ts";
import type { MatchOutlook, PlayedGame, PlayedMatch } from "./match-math.ts";
import { inSets, percentFor, sideName, SURFACES, type Matchup, type Pick } from "./matchup.ts";

const flip = (side: Side): Side => (side === "a" ? "b" : "a");
const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const word = (n: number) => WORDS[n] ?? String(n);
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${word(n)} times`);
const count = (n: number, one: string) => `${word(n)} ${one}${n === 1 ? "" : "s"}`;
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
/** The score before a game, or words for the first one. */
const when = (at: string) => (at === "0–0" ? "in the opening game" : `at ${at}`);

export interface SetStory {
  games: PlayedGame[];
  text: string;
}

export interface Story {
  title: string;
  lead: string;
  sets: SetStory[];
}

/** What happened in one set, told from its games. */
function tellSet(games: PlayedGame[], name: (side: Side) => string): string {
  const winner = games.at(-1)!.winner;
  const loser = flip(winner);
  const [w, l] = [name(winner), name(loser)];
  const broke = { a: 0, b: 0 };
  const score = { a: 0, b: 0 };
  /** Where the winner broke, with the winner's games first. */
  const breaks: { at: string; level: boolean }[] = [];
  let behind = { by: 0, at: "" };
  for (const g of games) {
    const at = `${score[winner]}–${score[loser]}`;
    if (!g.tiebreak && g.winner !== g.server) {
      broke[g.winner]++;
      if (g.winner === winner) breaks.push({ at, level: broke[winner] === broke[loser] + 1 });
    }
    score[g.winner]++;
    const by = score[loser] - score[winner];
    if (by > behind.by) behind = { by, at: `${score[winner]}–${score[loser]}` };
  }
  const comeback = behind.by >= 2 ? `${w} came back from ${behind.at} down` : "";

  const last = games.at(-1)!;
  if (last.tiebreak) {
    const points = `${last.tiebreak[winner]}–${last.tiebreak[loser]}`;
    if (!broke.a) return `Nobody lost serve all set. ${w} took the tiebreak ${points}.`;
    return comeback ? `${comeback} and took the tiebreak ${points}.` : `They broke each other ${times(broke.a)}, and ${w} took the tiebreak ${points}.`;
  }
  if (!score[loser]) return `${w} won every game and broke serve ${times(broke[winner])}.`;
  // The break after which the winner was never level again.
  const turn = breaks.filter((b) => b.level).at(-1)!;
  if (!broke[loser]) {
    if (broke[winner] > 1) return `${w} broke for the first time ${when(breaks[0].at)}, ${times(broke[winner])} in all, and never lost serve.`;
    return last.server === loser ? `One break settled it, in the very last game: ${w} took ${l}’s serve at ${turn.at}.` : `One break settled it. ${w} took ${l}’s serve ${when(turn.at)} and held on.`;
  }
  if (comeback) return `${comeback}. The break that counted came ${when(turn.at)}.`;
  return `${capital(count(broke.a + broke.b, "break"))} of serve, ${word(broke[winner])} of them for ${w}. The one that counted came ${when(turn.at)}.`;
}

/** The whole match in a few sentences, then set by set. */
export function storyFor(matchup: Matchup, played: PlayedMatch): Story {
  const name = (side: Side) => sideName(matchup, side);
  const { winner, sets, games, stats } = played;
  const loser = flip(winner);
  const [w, l] = [name(winner), name(loser)];
  const [mine, theirs] = [stats[winner], stats[loser]];
  const wonBy = sets.map((s): Side => (s.a > s.b ? "a" : "b"));
  const lostFirst = wonBy.indexOf(winner);
  const dropped = wonBy.filter((s) => s === loser).length;

  const shape =
    dropped === 0
      ? `${w} didn’t drop a set.`
      : lostFirst === 2
        ? `${w} was two sets down and won the next three.`
        : sets.length === matchup.bestOf
          ? lostFirst === 1
            ? `${w} lost the first set, and it took a deciding set to turn it around.`
            : sets.length === 5 && wonBy[1] === winner
              ? `${l} came back from two sets down to force a deciding set, but ${w} won it.`
              : `${l} took it to a deciding set.`
          : lostFirst === 1
            ? `${w} lost the first set and then took control.`
            : `${w} let one set go and still finished it in ${word(sets.length)}.`;

  const all = mine.points + theirs.points;
  const points =
    mine.points < theirs.points
      ? `${l} even won more points, ${theirs.points} to ${mine.points}, but ${w} won the ones that counted.`
      : mine.points === theirs.points
        ? `Both won exactly ${mine.points} points, so it came down to when they won them.`
        : mine.points / all < 0.525
          ? `Only ${count(mine.points - theirs.points, "point")} separated them out of ${all}.`
          : `Out of ${all} points, ${w} won ${mine.points}.`;

  const chances = (side: Side) => `${stats[side].breaks} of ${stats[side].breakPoints}`;
  const serve = !mine.breakPoints && !theirs.breakPoints
    ? "Neither of them had a single break point."
    : !theirs.breakPoints
      ? `${w} took ${chances(winner)} break points and didn’t face one.`
      : !mine.breakPoints
        ? `${w} never had a break point, and won it in the tiebreaks.`
        : `Of the break points, ${w} took ${chances(winner)} and ${l} ${chances(loser)}.`;

  const saved = theirs.matchPoints ? ` ${l} had ${count(theirs.matchPoints, "match point")} and couldn’t take ${theirs.matchPoints === 1 ? "it" : "them"}.` : "";

  return {
    title: `How ${w} won it ${inSets(sets.length)}`,
    lead: `${shape} ${points} ${serve}${saved}`,
    sets: sets.map((_, i) => {
      const own = games.filter((g) => g.set === i);
      return { games: own, text: tellSet(own, name) };
    }),
  };
}

export interface NumberRow {
  label: string;
  a: string;
  b: string;
  better: Side | null;
  /** How long each player's bar is, from 0 to 1. */
  bars?: Record<Side, number>;
}

const NUMBERS = ["Points won", "Won on serve", "Break points taken", "Games in a row"];

/** The match in numbers. Without a match, the same rows with nothing in them. */
export function numbersFor(played?: PlayedMatch): NumberRow[] {
  if (!played) return NUMBERS.map((label) => ({ label, a: "–", b: "–", better: null }));
  const run = { a: 0, b: 0 };
  let streak = 0;
  played.games.forEach((g, i) => {
    streak = g.winner === played.games[i - 1]?.winner ? streak + 1 : 1;
    run[g.winner] = Math.max(run[g.winner], streak);
  });
  const { a, b } = played.stats;
  const serve = (s: typeof a) => Math.round((s.serveWon / s.servePoints) * 100);
  const row = (label: string, x: number, y: number, text: [string, string] = [String(x), String(y)], most = Math.max(x, y, 1)): NumberRow => ({ label, a: text[0], b: text[1], better: x === y ? null : x > y ? "a" : "b", bars: { a: x / most, b: y / most } });
  return [
    row(NUMBERS[0], a.points, b.points),
    row(NUMBERS[1], serve(a), serve(b), [`${serve(a)}%`, `${serve(b)}%`], 100),
    row(NUMBERS[2], a.breaks, b.breaks, [`${a.breaks} of ${a.breakPoints}`, `${b.breaks} of ${b.breakPoints}`]),
    row(NUMBERS[3], run.a, run.b),
  ];
}

/** The score of a match in sets, with the chance it had before the first ball. */
function finalScore({ winner, sets }: PlayedMatch, bestOf: BestOf, outlook: MatchOutlook) {
  const need = (bestOf + 1) / 2;
  const lost = sets.length - need;
  return outlook.setScores.find((s) => (winner === "a" ? s.a === need && s.b === lost : s.b === need && s.a === lost))!;
}

/** The line under the result on the ticket: how often this winner wins in this many sets. */
export function howOften(played: PlayedMatch, bestOf: BestOf, outlook: MatchOutlook): string {
  const share = Math.round(finalScore(played, bestOf, outlook).chance * 100);
  return `That happens ${share > 1 ? `${share} times` : share ? "once" : "less than once"} in 100.`;
}

/** How usual this result is, next to every score the match could have had. */
export function howUsual(matchup: Matchup, played: PlayedMatch, outlook: MatchOutlook): string {
  const { winner, sets } = played;
  const w = sideName(matchup, winner);
  const chance = percentFor(matchup);
  const wins = winner === "a" ? chance : 100 - chance;
  const score = finalScore(played, matchup.bestOf, outlook);
  const share = Math.round(score.chance * 100) || "less than one";
  const likeliest = outlook.setScores.every((s) => s.chance <= score.chance);
  const who = wins < 50 ? `This one is an upset. Simulate it 100 times and ${w} wins about ${wins}` : `Simulate it 100 times and ${w} wins about ${wins}`;
  return `${who}, ${share} of them ${inSets(sets.length)}.${likeliest ? " No other score is more likely." : ""}`;
}

export interface Reason {
  kind: "level" | "surface" | "length";
  label: string;
  text: string;
  /** The favourite's chance with everything up to this step counted, in whole per cents. */
  after: number;
}

const COURTS: Record<Surface, string> = { hard: "hard courts", clay: "clay", grass: "grass" };
const elo = (n: number) => Math.round(n).toLocaleString("en-GB");

/** How the chance is built up from an even match: the level, then the court, then the length. */
export function reasonsFor(matchup: Matchup): Reason[] {
  const { a, b, surface, bestOf } = matchup;
  const name = (side: Side) => sideName(matchup, side);
  const chance = percentFor(matchup);
  const lead: Side = chance >= 50 ? "a" : "b";
  const of = (side: Side, n: number) => (side === "a" ? n : 100 - n);
  const rated = (key: "overall" | Surface) => {
    const [x, y] = [Math.round(a.era.ratings[key]), Math.round(b.era.ratings[key])];
    return { ahead: (x >= y ? "a" : "b") as Side, gap: Math.abs(x - y), high: elo(Math.max(x, y)), low: elo(Math.min(x, y)) };
  };

  const all = rated("overall");
  const level =
    all.gap < 15
      ? `There is almost nothing between them. Our Elo has ${name(all.ahead)} at ${all.high} and ${name(flip(all.ahead))} at ${all.low} across all courts.`
      : `Our Elo has ${name(all.ahead)} at ${all.high} across all courts and ${name(flip(all.ahead))} at ${all.low}. That is a ${all.gap < 60 ? "small" : all.gap < 150 ? "clear" : "big"} lead of ${all.gap}.`;

  const here = rated(surface);
  const elsewhere = SURFACES.filter((s) => s !== surface)
    .map((s) => ({ s, percent: percentFor({ ...matchup, surface: s }) }))
    .reduce((x, y) => (Math.abs(y.percent - chance) > Math.abs(x.percent - chance) ? y : x));
  const moved = of(lead, elsewhere.percent);
  const court =
    (here.gap < 15
      ? `On ${COURTS[surface]} alone they are level, at ${here.high} and ${here.low}.`
      : `On ${COURTS[surface]} alone ${name(here.ahead)} leads by ${here.gap}, ${here.high} to ${here.low}. This counts as much as the level across all courts.`) +
    (moved === of(lead, chance)
      ? " The other courts would change nothing."
      : moved < 50
        ? ` On ${COURTS[elsewhere.s]} ${name(flip(lead))} would be the favourite, at ${100 - moved}%.`
        : ` On ${COURTS[elsewhere.s]} ${name(lead)} would have ${moved}%.`);

  const other: BestOf = bestOf === 5 ? 3 : 5;
  const there = of(lead, percentFor({ ...matchup, bestOf: other }));
  const now = of(lead, chance);
  const length =
    there === now
      ? `Best of ${other} would give the same chance.`
      : bestOf === 5
        ? `Best of 5 gives the better player more time to recover from a bad set. Over best of 3 ${name(lead)} would have ${there}%, not ${now}%.`
        : `Best of 3 is short, so one bad set can decide it. Over best of 5 ${name(lead)} would have ${there}%, not ${now}%.`;

  // The level alone is a match on a court where each is exactly as good as anywhere else.
  const plain = (p: Pick): Pick => ({ ...p, era: { ...p.era, ratings: { ...p.era.ratings, [surface]: p.era.ratings.overall } } });
  return [
    { kind: "level", label: "The level", text: level, after: of(lead, percentFor({ ...matchup, a: plain(a), b: plain(b), bestOf: 3 })) },
    { kind: "surface", label: "The court", text: court, after: of(lead, percentFor({ ...matchup, bestOf: 3 })) },
    { kind: "length", label: "The length", text: length, after: now },
  ];
}
