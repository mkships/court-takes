import type { MatchStats } from "./facts.ts";
import type { Take } from "./check.ts";

// Meetings are real, up to September 2025. Ratings, form, serve and return numbers are made up.
export const gauffOsaka: MatchStats = {
  matchId: "sample-gauff-osaka", bestOf: 3, startsAt: "2027-01-22T04:00:00Z", statsTo: "2027-01-20", tour: "WTA", event: "Australian Open", round: "Round 3", surface: "hard",
  a: { id: "sample-gauff", name: "Coco Gauff", short: "Gauff", country: "USA", seed: 3, rank: 3, recent: [true, true, true, false, true, true, true, true, false, true], serve: { pct: 57, matches: 38 }, return: { pct: 47, matches: 38 } },
  b: { id: "sample-osaka", name: "Naomi Osaka", short: "Osaka", country: "JPN", seed: 16, rank: 16, recent: [true, true, false, true, true, true, false, true, false, true], serve: { pct: 63, matches: 31 }, return: { pct: 42, matches: 31 } },
  chance: { hard: 56, clay: 71, grass: 52 },
  meetings: [
    { year: 2025, event: "US Open", surface: "hard", winner: "b", score: "6–3 6–2" },
    { year: 2024, event: "China Open", surface: "hard", winner: "a", score: "3–6 6–4", retired: true },
    { year: 2022, event: "San Jose", surface: "hard", winner: "a", score: "6–4 6–4" },
    { year: 2021, event: "Cincinnati", surface: "hard", winner: "b", score: "4–6 6–3 6–4" },
    { year: 2020, event: "Australian Open", surface: "hard", winner: "a", score: "6–3 6–4" },
    { year: 2019, event: "US Open", surface: "hard", winner: "b", score: "6–3 6–0" },
  ],
};
export const gauffOsakaTake: Take = {
  line: { text: "Gauff returns better, Osaka serves better. Nearly even.", facts: ["return", "serve", "chance"] },
  favourite: [
    { text: "Gauff returns better. She wins 47% of return points on hard courts, and Osaka wins 42%.", facts: ["return"] },
    { text: "Gauff has won 8 of the last 10 matches, and Osaka has won 7.", facts: ["form"] },
  ],
  underdog: [
    { text: "Osaka serves better. She wins 63% of serve points on hard courts, and Gauff wins 57%.", facts: ["serve"] },
    { text: "Osaka won their latest meeting, 6–3 6–2 at the 2025 US Open, to level the series at 3–3.", facts: ["last_meeting", "h2h"] },
  ],
};
// Two made-up players who have never met, one with too few matches to rate the serve.
export const firstMeeting: MatchStats = {
  matchId: "sample-first-meeting", bestOf: 5, startsAt: "2027-05-24T09:00:00Z", statsTo: "2027-05-22", tour: "ATP", event: "Roland-Garros", round: "Round 1", surface: "clay",
  a: { id: "sample-marchetti", name: "Luca Marchetti", short: "Marchetti", country: "ITA", seed: 22, rank: 24, recent: [false, true, true, false, true, true, false, true, false, true], serve: { pct: 64, matches: 22 }, return: { pct: 41, matches: 22 } },
  b: { id: "sample-lindqvist", name: "Emil Lindqvist", short: "Lindqvist", country: "SWE", rank: 143, recent: [true, true, true, true, true, false, true, true, true, true], serve: { pct: 61, matches: 4 }, return: { pct: 40, matches: 4 } },
  chance: { hard: 66, clay: 74, grass: 63 }, meetings: [],
};
export const firstMeetingTake: Take = {
  line: { text: "Lindqvist has the better form, but the model favours Marchetti.", facts: ["form", "chance"] },
  favourite: [{ text: "The model gives Marchetti 74% on clay, a clear lead.", facts: ["chance"] }],
  underdog: [{ text: "Lindqvist has won 9 of the last 10 matches, and Marchetti has won 6.", facts: ["form"] }],
};

export const SAMPLES = [
  { stats: gauffOsaka, take: gauffOsakaTake, fansA: 39 },
  { stats: firstMeeting, take: firstMeetingTake, fansA: 81 },
];
