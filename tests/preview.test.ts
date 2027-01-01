import assert from "node:assert/strict";
import { test } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import { checkSentence, checkTake, LIMITS, type Take } from "@/lib/preview/check";
import { buildFacts, type MatchStats } from "@/lib/preview/facts";
import { FALLBACK, MODEL, MONTHLY_LIMIT_USD, userPrompt, writePreview } from "@/lib/preview/generate";
import practiceDay from "@/data/practice-day.json";
import practicePreviews from "@/data/practice-previews.json";
import { buildStats, type PastMatch } from "@/lib/preview/stats";
import { plainTake } from "@/lib/preview/plain";
import { firstMeeting, firstMeetingTake, gauffOsaka, gauffOsakaTake } from "@/lib/preview/samples";

const facts = buildFacts(gauffOsaka);
const check = (text: string, ids: string[], m: MatchStats = gauffOsaka) => checkSentence({ text, facts: ids }, m, m === gauffOsaka ? facts : buildFacts(m), LIMITS.sentence);

const good: [string, string[]][] = [
  ["Osaka serves better, while Gauff returns better.", ["serve", "return"]],
  ["Gauff has won eight of the last ten matches.", ["form"]],
  ["Osaka trails on return points, 42% to 47%.".replace("42% to 47%", "with 42%"), ["return"]],
  ["They are level at 3-3, and all 6 meetings were on hard courts.", ["h2h", "h2h_surface"]],
  ["Osaka beat Gauff 6–3 6–2 at the 2025 US Open.", ["last_meeting"]],
  ["Osaka’s serve wins 63 percent of points.", ["serve"]],
  ["Gauff is ranked No. 3 and Osaka No. 16.", ["rank_a", "rank_b"]],
  ["Hard-court serving favours Osaka.", ["serve"]],
  ["Across the last 52 weeks, Osaka serves better.", ["serve"]],
  ["On clay the model gives Gauff 71%.", ["chance_clay"]],
  ["The model favours Gauff on clay.", ["chance_clay"]],
  ["Osaka serves better than Gauff, who returns better.", ["serve", "return"]],
];
for (const [t, ids] of good) test(`accepts: ${t}`, () => assert.deepEqual(check(t, ids), []));

const bad: [string, string, string[], RegExp][] = [
  ["invented number", "Gauff wins 49% of return points.", ["return"], /not in the cited/],
  ["invented number in words", "Gauff has won nine of the last 10 matches.", ["form"], /not in the cited/],
  ["right number, wrong player", "Osaka wins 47% of return points.", ["return"], /other player's/],
  ["right number, wrong unit", "Gauff has won 47 of the last 10 matches.", ["form", "return"], /other player's|not in the cited/],
  ["right number, wrong fact", "Gauff wins 63% of return points.", ["return"], /serve|not in the cited/],
  ["its own sum", "Gauff wins 5 more return points in every 100.", ["return"], /not in the cited/],
  ["swapped comparison, no number", "Osaka returns better.", ["return"], /do not show/],
  ["swapped halves", "Gauff serves better, Osaka returns better.", ["serve", "return"], /do not show/],
  ["another court's chance passed off as this match's", "The model favours Gauff.", ["chance_clay"], /without citing/],
  ["swapped comparison on another court", "The model favours Osaka on clay.", ["chance_clay"], /do not show/],
  ["swapped comparison after who", "Gauff meets Osaka, who returns better.", ["return"], /do not show/],
  ["a surface word that is not about a court", "Hard-hitting Osaka serves better.", ["serve"], /could be a name/],
  ["a surface no fact covers", "Clay-court serving favours Osaka.", ["serve"], /mentions clay/],
  ["swapped head-to-head", "Gauff won their latest meeting.", ["last_meeting"], /do not show/],
  ["swapped result with beat", "Gauff beat Osaka at the 2025 US Open.", ["last_meeting"], /do not show/],
  ["lead in a level series", "Gauff leads their meetings 3–3.", ["h2h"], /do not show/],
  ["edge from a level fact", "Gauff has the better recent form.", ["form"], /do not show/],
  ["overstated gap", "Gauff is clearly better on return.", ["return"], /small gap/],
  ["outside knowledge", "Osaka is back from a back injury.", ["h2h"], /injury/],
  ["tactics we do not store", "Gauff wins the long rallies.", ["return"], /rallies/],
  ["another player", "Osaka beat Sabalenka at the 2025 US Open.", ["last_meeting"], /Sabalenka/],
  ["another player first", "Sabalenka lost at the 2025 US Open.", ["last_meeting"], /Sabalenka/],
  ["another event", "Osaka won their latest meeting at Wimbledon.", ["last_meeting"], /Wimbledon/],
  ["betting language", "Gauff is the value bet.", ["chance"], /value/],
  ["no fact cited", "Gauff looks good here.", [], /cites no/],
  ["fact that does not exist", "Gauff has the edge.", ["elo"], /does not exist/],
  ["topic without its fact", "Gauff returns better.", ["form"], /without citing/],
  ["hedged comparison", "Osaka is not better on return.", ["return"], /hedges/],
  ["too long", "Gauff returns better. ".repeat(9), ["return"], /over the limit/],
];
for (const [why, t, ids, because] of bad) test(`rejects ${why}: ${t.slice(0, 60)}`, () => assert.match(check(t, ids).join("; "), because));

test("the text on the design passes", () => {
  assert.deepEqual(checkTake(gauffOsakaTake, gauffOsaka, facts), []);
  assert.deepEqual(checkTake(firstMeetingTake, firstMeeting, buildFacts(firstMeeting)), []);
});
test("calling a one-sided match close is rejected", () => assert.notDeepEqual(check("Nearly even.", ["chance"], firstMeeting), []));
test("a rate from four matches never becomes a fact", () => assert.equal(buildFacts(firstMeeting).some((f) => f.topic === "serve"), false));

test("results months old are never called form", () => {
  const old = buildFacts({ ...gauffOsaka, statsTo: "2026-05-25" });
  assert.equal(old.some((f) => f.topic === "form"), false);
  assert.match(checkSentence({ text: "Gauff has the better recent form.", facts: ["chance"] }, gauffOsaka, old, 150).join(), /without citing a form fact/);
});

test("off-season results count, with their month, but are never called form", () => {
  const m = { ...gauffOsaka, startsAt: "2027-01-01T09:00:00Z", statsTo: "2026-11-22", a: { ...gauffOsaka.a, recent: Array(10).fill(true).fill(false, 8) }, b: { ...gauffOsaka.b, recent: Array(10).fill(true).fill(false, 5) } };
  const f = buildFacts(m);
  const say = (text: string) => checkSentence({ text, facts: ["last_results"] }, m, f, 150);
  assert.deepEqual(say("Gauff won 8 of her last 10 matches, up to November 2026, and Osaka won 5."), []);
  assert.deepEqual(say(f.find((x) => x.id === "last_results")!.text), []);
  assert.match(say("Gauff has the better recent form.").join(), /without citing a form fact/);
  assert.match(say("Osaka won 8 of her last 10 matches.").join(), /other player's/);
});

test("plain text always passes its own check", () => {
  const player = (short: string) => ({ id: short, name: short, short });
  const flip = (m: MatchStats): MatchStats => ({ ...m, a: m.b, b: m.a, chance: { hard: 100 - m.chance.hard, clay: 100 - m.chance.clay, grass: 100 - m.chance.grass }, meetings: m.meetings.map((x) => ({ ...x, winner: x.winner === "a" ? "b" : "a" })) });
  const level: MatchStats = { ...gauffOsaka, chance: { hard: 50, clay: 50, grass: 50 } };
  const bare: MatchStats = { ...firstMeeting, a: player("Marchetti"), b: player("Lindqvist") };
  const mixed: MatchStats = { ...gauffOsaka, meetings: gauffOsaka.meetings.map((x, i) => ({ ...x, surface: i % 3 ? "clay" : "hard" })) };
  const long: MatchStats = { ...gauffOsaka, a: { ...gauffOsaka.a, short: "Auger-Aliassime" }, b: { ...gauffOsaka.b, short: "Davidovich Fokina" } };
  const accents: MatchStats = { ...gauffOsaka, a: { ...gauffOsaka.a, short: "Świątek" }, b: { ...gauffOsaka.b, short: "Muchová" } };
  const offSeason: MatchStats = { ...gauffOsaka, startsAt: "2027-01-01T09:00:00Z", statsTo: "2026-11-22", a: { ...gauffOsaka.a, recent: Array(10).fill(true) } };
  for (const m of [gauffOsaka, firstMeeting, level, bare, mixed, long, accents, offSeason]) for (const x of [m, flip(m)]) {
    const f = buildFacts(x);
    assert.deepEqual(checkTake(plainTake(x, f), x, f), [], JSON.stringify(plainTake(x, f)));
  }
});

// A stand-in for the API that replies with the given takes in order.
function fake(...takes: (Take | string | Error | { stop: string })[]) {
  const sent: Anthropic.MessageCreateParams[] = [];
  const client = { messages: { create: async (p: Anthropic.MessageCreateParams) => {
    sent.push({ ...p, messages: [...p.messages] });
    const t = takes.shift();
    if (t === undefined) throw new Error("called too often");
    if (t instanceof Error) throw t;
    if (typeof t === "object" && "stop" in t) return { content: [], stop_reason: t.stop, usage: { input_tokens: 1000, output_tokens: 500 } };
    return { content: [{ type: "text", text: typeof t === "string" ? t : JSON.stringify(t) }], stop_reason: "end_turn", usage: { input_tokens: 1000, output_tokens: 500 } };
  } } } as unknown as Anthropic;
  return { client, sent };
}
const lie: Take = { ...gauffOsakaTake, line: { text: "Osaka returns better.", facts: ["return"] } };
const money = { spentUsd: 0, limitUsd: MONTHLY_LIMIT_USD };

test("a good answer is used as it is", async () => {
  const { client, sent } = fake(gauffOsakaTake);
  const p = await writePreview(client, gauffOsaka, money);
  assert.equal(p.source, "ai"); assert.equal(sent.length, 1); assert.equal(sent[0]!.model, MODEL);
  assert.equal(p.costUsd.toFixed(4), "0.0070");
});
test("a rejected answer gets one retry that says what was wrong", async () => {
  const { client, sent } = fake(lie, gauffOsakaTake);
  const p = await writePreview(client, gauffOsaka, money);
  assert.equal(p.source, "ai"); assert.equal(sent[1]!.messages.length, 3);
  assert.match(String(sent[1]!.messages[2]!.content), /facts do not show/);
});
test("the AI is told when nothing favours the underdog", async () => {
  const prompt = (m: MatchStats) => userPrompt(m, buildFacts(m));
  assert.doesNotMatch(prompt(gauffOsaka), /leave underdog empty/);
  assert.match(prompt({ ...firstMeeting, a: { ...firstMeeting.a, recent: undefined, rank: 5 }, b: { ...firstMeeting.b, recent: undefined, rank: 90 } }), /leave underdog empty/);
});
test("two rejected answers fall back to plain text", async () => {
  const p = await writePreview(fake(lie, "not json").client, gauffOsaka, money);
  assert.equal(p.source, "plain"); assert.ok(p.costUsd > 0);
});
test("a spent budget makes no call", async () => {
  const { client, sent } = fake();
  const p = await writePreview(client, gauffOsaka, { ...money, spentUsd: 20 });
  assert.equal(p.source, "plain"); assert.equal(sent.length, 0);
});
test("the main model writes right up to the limit", async () => {
  const { client, sent } = fake(gauffOsakaTake);
  await writePreview(client, gauffOsaka, { ...money, spentUsd: 19.99 });
  assert.equal(sent[0]!.model, MODEL);
});
for (const [why, failure] of [["declines", { stop: "refusal" }], ["is down", new Anthropic.APIConnectionError({ message: "down" })]] as const) {
  test(`when Sonnet ${why}, Opus starts fresh and still gets its retry`, async () => {
    const { client, sent } = fake(lie, failure, lie, gauffOsakaTake);
    const p = await writePreview(client, gauffOsaka, money);
    assert.deepEqual(sent.map((x) => x.model), [MODEL, MODEL, FALLBACK, FALLBACK]);
    assert.equal(sent[2]!.messages.length, 1); assert.equal(p.source, "ai"); assert.equal(p.model, FALLBACK);
    assert.ok(p.costUsd > 0.034); // the backup's calls are counted at its own price
  });
  test(`when Sonnet and Opus both fail because it ${why}, the text is plain`, async () => {
    const p = await writePreview(fake(failure, failure, failure).client, gauffOsaka, money);
    assert.equal(p.source, "plain");
  });
}

const past = (date: string, winner: string, loser: string, score: string, served?: [number, number, number, number]): PastMatch => ({
  date, event: "Us Open", surface: "hard", winner, loser, score, walkover: score === "W/O",
  served: served && { winner: { played: served[0], won: served[1] }, loser: { played: served[2], won: served[3] } },
});
test("stats come from earlier results, newest first", () => {
  const rating = (elo: number) => ({ elo, matches: 50 });
  const level = { overall: rating(1800), hard: rating(1800), clay: rating(1800), grass: rating(1800) };
  const s = buildStats(
    { matchId: "x", tour: "WTA", event: "Doha", round: "Final", surface: "hard", bestOf: 3, a: { id: "a", name: "A A", short: "A" }, b: { id: "b", name: "B B", short: "B" } },
    { a: { ...level, clay: rating(2000) }, b: level },
    [
      past("2024-08-26", "b", "a", "6-4 7-6(5)", [80, 60, 80, 40]), // over a year ago, so not in the serve numbers
      past("2026-01-05", "a", "c", "6-1 6-1", [50, 40, 50, 20]),
      past("2026-01-12", "a", "b", "W/O"),
      past("2026-01-19", "b", "a", "6-3 2-0 RET", [40, 30, 50, 25]),
    ],
    "2026-01-25",
  );
  assert.deepEqual(s.meetings, [
    { year: 2026, event: "US Open", surface: "hard", winner: "b", score: "6–3 2–0", retired: true },
    { year: 2024, event: "US Open", surface: "hard", winner: "b", score: "6–4 7–6" },
  ]);
  assert.deepEqual(s.a.recent, [false, true, false]);
  assert.deepEqual(s.a.serve, { pct: 65, matches: 2 }); // 40 and 25 of 100
  assert.deepEqual(s.a.return, { pct: 44, matches: 2 }); // 30 and 10 of 90
  assert.equal(s.chance.hard, 50);
  assert.ok(s.chance.clay > 50);
});
test("a meeting on a court nobody recorded still counts, and nothing is said about the courts", () => {
  const rating = { elo: 1800, matches: 50 };
  const level = { overall: rating, hard: rating, clay: rating, grass: rating };
  const s = buildStats(
    { matchId: "x", tour: "WTA", event: "United Cup", round: "Round robin", surface: "hard", bestOf: 3, a: { id: "a", name: "A A", short: "A" }, b: { id: "b", name: "B B", short: "B" } },
    { a: level, b: level },
    [{ ...past("2024-11-11", "b", "a", "4-6 6-1 7-6(1)"), event: "BJK Cup Finals", surface: null }, { ...past("2026-05-18", "a", "b", "6-4 7-6(4)"), surface: "clay" }],
    "2026-12-20",
  );
  assert.deepEqual(s.meetings.map((x) => [x.winner, x.surface]), [["a", "clay"], ["b", undefined]]);
  const told = buildFacts(s);
  assert.match(told.find((f) => f.id === "h2h")!.text, /1–1/);
  assert.equal(told.find((f) => f.id === "h2h_surface"), undefined);
});
test("every practice match has a preview that agrees with the board", () => {
  assert.equal(practicePreviews.length, practiceDay.matches.length);
  for (const p of practicePreviews as unknown as { stats: MatchStats }[]) {
    const m = practiceDay.matches.find((x) => x.id === p.stats.matchId)!;
    assert.equal(p.stats.chance[p.stats.surface], m.chanceA);
    assert.equal(p.stats.a.short, m.a.short);
  }
});
