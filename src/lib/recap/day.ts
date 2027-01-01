import { chanceOf, counts, modelPick, otherSide, pointsFor, settle, tally, type Tally } from "@/lib/scoring";
import type { BoardMatch, Day, Event, Outcome, Side } from "@/lib/types";

/** A match of the Daily Takes, with its place in the eight and its tournament. */
export interface DayMatch extends BoardMatch {
  /** 1 to 8. Position 1 is the match of the day. */
  position: number;
  event: string;
  inPlay: boolean;
}

export interface EightDay {
  /** The day in a share link: YYYY-MM-DD, or one of the practice ids below. */
  day: string;
  practice?: boolean;
  event: Event;
  matches: DayMatch[];
  /** When a score on this day last changed. UTC. */
  updatedAt: string | null;
}

/** A fan's picks by match id. */
export type Picks = Record<string, Side>;

/** How many fans picked each side, by match id. */
export type FanTakes = Record<string, { a: number; b: number }>;

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"];
export const word = (n: number) => WORDS[n] ?? String(n);

interface Games {
  a: number;
  b: number;
}

/** 6–4, 7–5, 7–6, or longer final sets such as 10–8. */
const setIsOver = ({ a, b }: Games) => {
  const [high, low] = a > b ? [a, b] : [b, a];
  return high >= 6 && (high - low >= 2 || high >= 7) && high !== low;
};

/** Turns a stored match into an outcome. Undefined while there is no winner. */
export function outcomeOf(m: { status: string; winner: Side | null; sets: Games[] }): Outcome | undefined {
  if (!m.winner) return undefined;
  const { winner } = m;
  const score = m.sets.map((s) => (winner === "a" ? `${s.a}–${s.b}` : `${s.b}–${s.a}`)).join(", ");
  if (m.status === "finished") return { kind: "completed", winner, score };
  // A default ends a match early, so it follows the rule for retirements.
  if (m.status === "retired" || m.status === "defaulted") return { kind: "retired", winner, score, setsCompleted: m.sets.filter(setIsOver).length };
  if (m.status === "walkover") return { kind: "walkover", winner };
  return undefined;
}

/** "7–6, 4–6" as separate sets, for places that space them out. */
export const setsOf = (score: string) => score.split(/,?\s+/);

export const PRACTICE = "practice";
/** Shared after the results are revealed. A link to the picks alone must not give them away. */
export const PRACTICE_RESULTS = "practice-results";

/** The Today page's practice day in the shape the recap and the cards use. */
export function practiceDay(today: Day, revealed: boolean): EightDay {
  const event = { ...today.event, name: `${today.event.name} ${today.season}` };
  return {
    day: revealed ? PRACTICE_RESULTS : PRACTICE,
    practice: true,
    event,
    updatedAt: null,
    matches: today.eight.map((id, i) => {
      const match = today.matches.find((m) => m.id === id)!;
      return { ...match, position: i + 1, event: event.name, inPlay: false, outcome: revealed ? match.outcome : undefined };
    }),
  };
}

export const isOver = (day: EightDay) => day.matches.every((m) => m.outcome);

export interface Upset {
  match: DayMatch;
  winner: Side;
  /** The model's chance for the player who won. */
  chance: number;
}

/** The winner the model gave the lowest chance. Null when every favourite won. */
export function upsetOf(matches: DayMatch[]): Upset | null {
  let upset: Upset | null = null;
  for (const match of matches) {
    if (!match.outcome || !counts(match.outcome)) continue;
    const { winner } = match.outcome;
    const chance = chanceOf(match, winner);
    if (chance < 50 && (!upset || chance < upset.chance)) upset = { match, winner, chance };
  }
  return upset;
}

export interface Summary {
  /** Null when the fan picked none of the day's matches. */
  mine: Tally | null;
  model: Tally;
  picked: number;
  finished: number;
  left: number;
  /** What the fan's unfinished picks would earn. */
  stillToWin: number;
  upset: Upset | null;
}

export function summarise({ matches }: EightDay, picks: Picks): Summary {
  const picked = matches.filter((m) => picks[m.id]);
  const finished = matches.filter((m) => m.outcome).length;
  return {
    mine: picked.length ? tally(matches, (m) => picks[m.id]) : null,
    model: tally(matches, modelPick),
    picked: picked.length,
    finished,
    left: matches.length - finished,
    stillToWin: picked.filter((m) => settle(m, picks[m.id]).result === "pending").reduce((n, m) => n + pointsFor(chanceOf(m, picks[m.id])), 0),
    upset: upsetOf(matches),
  };
}

/** The line under the scoreboard, about right picks. */
export function verdict({ mine, model, left }: Summary): string {
  const toPlay = left ? `, with ${word(left)} to play` : "";
  if (!mine) return left ? `CourtTake AI has ${model.right} of ${model.of}${toPlay}.` : `CourtTake AI got ${model.right} of ${model.of}.`;
  const gap = mine.right - model.right;
  if (gap === 0 && left) return `Level${toPlay}.`;
  if (gap === 0) {
    const points = mine.points - model.points;
    return points ? `Level on right picks, and ${Math.abs(points)} points ${points > 0 ? "ahead" : "behind"}.` : "You finished level with CourtTake AI.";
  }
  if (left) return `You ${gap > 0 ? "lead" : "trail"} by ${word(Math.abs(gap))}${toPlay}.`;
  // More right picks can still mean fewer points, so this doesn't name a winner.
  return gap > 0 ? `You got ${word(gap)} more right than CourtTake AI.` : `CourtTake AI got ${word(-gap)} more right than you.`;
}

/** Below this many picks, a split says more about who turned up than about what fans think. */
export const MIN_FANS = 20;

/** The share of fans who picked a side, as a whole per cent, once enough have picked. */
export function fanShare(fans: FanTakes, matchId: string, side: Side): number | null {
  const split = fans[matchId];
  const total = split ? split.a + split.b : 0;
  return total < MIN_FANS ? null : Math.round((100 * split[side]) / total);
}

/** How many of the day's matches the average fan got right. Null unless every match has enough fans. */
export function averageFan(matches: DayMatch[], fans: FanTakes): number | null {
  let right = 0;
  for (const m of matches) {
    if (!m.outcome || !counts(m.outcome)) continue;
    const share = fanShare(fans, m.id, m.outcome.winner);
    if (share === null) return null;
    right += share / 100;
  }
  return Math.round(right * 10) / 10;
}

export const isDay = (text: string) => /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(`${text}T12:00:00Z`)) && addDays(text, 0) === text;

export function addDays(day: string, by: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
}

const named = (day: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options }).format(new Date(`${day}T12:00:00Z`));
export const weekday = (day: string) => named(day, { weekday: "long" });
export const shortWeekday = (day: string) => named(day, { weekday: "short" });
/** "Friday 22 January" */
export const longDay = (day: string) => named(day, { weekday: "long", day: "numeric", month: "long" }).replace(",", "");

export const dayLabel = (d: EightDay) => (d.practice ? "Practice day" : longDay(d.day));

/** Monday to Sunday around a day. */
export function weekOf(day: string): string[] {
  const back = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => addDays(day, i - back));
}

export interface WeekRow {
  day: string;
  mine: number | null;
  model: number | null;
}

/** Right picks for each day of the week. Null where there were no matches, or no picks. */
export const weekRows = (week: string[], days: EightDay[], picks: Picks): WeekRow[] =>
  week.map((day) => {
    const found = days.find((d) => d.day === day);
    if (!found || !found.matches.some((m) => m.outcome)) return { day, mine: null, model: null };
    const { mine, model } = summarise(found, picks);
    return { day, mine: mine?.right ?? null, model: model.right };
  });

export const winnerOf = (m: DayMatch) => (m.outcome ? m[m.outcome.winner] : null);
export const loserOf = (m: DayMatch) => (m.outcome ? m[otherSide(m.outcome.winner)] : null);
