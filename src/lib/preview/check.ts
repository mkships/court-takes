// Rejects any sentence that says something the stored facts do not.
// It fails closed: a sentence it cannot follow is rejected, and the page
// falls back to plain text built straight from the facts.

import type { Side } from "../types.ts";
import { favourite, otherSide, type Fact, type MatchStats, type Topic } from "./facts.ts";

export interface Sentence { text: string; facts: string[] }
export interface Take {
  line: Sentence; // the one-line reason on the match board
  favourite: Sentence[]; // why the model leans the way it does
  underdog: Sentence[]; // the best case against it
}

export const LIMITS = { line: 70, sentence: 150 };

const WORDS: Record<string, number> = {
  zero: 0, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90, hundred: 100,
  second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
};
// Sums the AI worked out itself. The facts never contain them.
const DERIVED = /\b(half|twice|double[ds]?|triple[ds]?|once|dozen|majority|most|mostly|two[- ]thirds|three[- ]quarters|a (third|quarter)|per ?cent(age)? points?|streak|in a row|straight|consecutive|unbeaten|undefeated|every|always)\b/i;
// Things we store nothing about, plus betting language.
const UNKNOWN = /\b(injur\w*|fit(ness)?|fatigue\w*|tired|rest(ed)?|weather|heat|wind\w*|crowd|fans?|home|coach\w*|confiden\w*|nerv\w*|mental\w*|pressure|motivat\w*|momentum|rall(y|ies)|baseline|net|forehands?|backhands?|slices?|drop ?shots?|volleys?|aces?|double faults?|break points?|tie-?breaks?|first serves?|second serves?|speed|power\w*|movement|footwork|variety|style|experience\w*|age|young\w*|old\w*|veteran|titles?|trophy|trophies|champion\w*|finals?|semi-?finals?|quarter-?finals?|slams?|career|debut|odds|bets?|betting|gambl\w*|wager\w*|value|lock|upset\w*|revenge|rival\w*)\b/i;
const BIG_WORDS = /\b(far|much|clear(ly)?|easily|comfortabl[ey]|heav(y|ily)|huge|hugely|big|dominat\w*|dominant|strongly|well ahead|way)\b/i;
const CLOSE_WORDS = /\b(level|even|evenly|nearly|close|closest|coin|toss|tight|little between|split)\b/i;
const UP = /\b(better|stronger|higher|more|edge|edges|leads?|leading|ahead|favou?rites?|favou?rs?|favou?red|superior|best|sharper|hotter|tops?|took|beat|beats|beaten|defeat(s|ed)?|won(?=\s+(their|the|at|in|when|on|last|it)\b))\b/i;
const DOWN = /\b(worse|weaker|lower|less|fewer|behind|trails?|trailing|underdog|lost)\b/i;
const NEGATION = /\b(not|never|no|n't|without|neither|nor|hardly|barely|isn't|hasn't|doesn't|unless|if|would|could|might)\b/i;
const TOPIC: Partial<Record<Topic, RegExp>> = {
  chance: /\b(model|win chances?)\b/i,
  serve: /\bserv(e|es|ed|er|ing|ice)\b/i,
  return: /\breturn(s|ed|er|ing)?\b/i,
  form: /\b(form|recent|recently)\b/i,
  results: /\blast ((?!52\b)\d+|five|six|seven|eight|nine|ten)\b/i,
  h2h: /\b(meetings?|met|head-to-head|each other|series|won their (latest|last))\b/i,
  rank: /\brank(s|ed|ing|ings)?\b/i,
  seed: /\bseed(s|ed|ing)?\b/i,
};
// A sentence may open with one of these or with a word from its facts. Anything else could be a name.
const OPENERS = new Set("A Across After Against All Also An And As At Because Before Between Both By But Even For Form From Head Here History In It Its Level Little Nearly Neither Nothing On Only Over Overall Rankings Recent Return Returning Serve Serving She He Since So Still That The Their There These They This Though Two While With Yet".split(" "));
const SURFACE_OPENER = /^(Hard|Clay|Grass)[- ]courts?\b/;
const SURFACES = ["hard", "clay", "grass"] as const;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const norm = (s: string) => s.normalize("NFC").replace(/[’‘]/g, "'").replace(/(\d)\s*[-‐‑−–—]\s*(\d)/g, "$1–$2").replace(/\s*per ?cent\b(?! points?)/gi, "%").replace(/(\d)\s+%/g, "$1%");

/** Form is made of results, but old results are not form. The other courts' chances come from the model too, so "the model gives X 69% on clay" may cite one. The court must be named. */
const covers = (f: Fact, topic: Topic, text: string) =>
  f.topic === topic || (topic === "results" && f.topic === "form") || (topic === "chance" && f.topic === "surface" && new RegExp(`\\b${f.id.replace("chance_", "")}\\b`, "i").test(text));

interface Num { v: string; at: number }

export function numbersIn(text: string): Num[] {
  const out: Num[] = [];
  const re = /\d+–\d+(?:–\d+)*|\d[\d,]*(?:\.\d+)?%?|\p{L}+/gu;
  for (const m of text.matchAll(re)) {
    const w = m[0];
    if (/^\d/.test(w)) out.push({ v: w.replace(/,/g, ""), at: m.index });
    else {
      const n = WORDS[w.toLowerCase()];
      if (n !== undefined) out.push({ v: String(n) + (text.slice(m.index + w.length).startsWith("%") ? "%" : ""), at: m.index });
      else if (/^one$/i.test(w) && /^\s+(of|win|loss|match|meeting|time|set)\b/i.test(text.slice(m.index + w.length))) out.push({ v: "1", at: m.index });
    }
  }
  return out;
}

export function checkSentence(s: Sentence, m: MatchStats, facts: Fact[], max: number): string[] {
  const bad: string[] = [];
  const text = norm(s.text).trim();
  const cited = s.facts.map((id) => facts.find((f) => f.id === id));
  if (cited.length === 0) bad.push("cites no fact");
  if (cited.some((f) => !f)) bad.push(`cites a fact that does not exist: ${s.facts.filter((id) => !facts.some((f) => f.id === id)).join(", ")}`);
  const known = cited.filter((f): f is Fact => !!f);

  if (!text) return ["is empty"];
  if (text.length > max) bad.push(`is ${text.length} characters, over the limit of ${max}`);
  for (const [re, why] of [[DERIVED, "works out or implies a number"], [UNKNOWN, "talks about something not in the facts"]] as const) {
    const hit = text.match(re);
    if (hit) bad.push(`${why}: "${hit[0]}"`);
  }

  // Names. Anything capitalised that is not in the facts came from outside them.
  const names: Record<Side, string> = { a: norm(m.a.short), b: norm(m.b.short) };
  const seen: { side: Side; at: number }[] = [];
  for (const side of ["a", "b"] as const) {
    for (const hit of text.matchAll(new RegExp(`(?<!\\p{L})${escape(names[side])}(?!\\p{L})`, "gu"))) seen.push({ side, at: hit.index });
  }
  seen.sort((x, y) => x.at - y.at);
  const source = norm([m.a.short, m.b.short, m.event, ...known.map((f) => f.text)].join(" "));
  const vocab = new Set(source.match(/\p{L}+/gu) ?? []);
  for (const hit of text.matchAll(/\p{Lu}\p{L}*/gu)) {
    const start = hit.index === 0 || /[.!?]\s+$/.test(text.slice(0, hit.index));
    if (!start && !vocab.has(hit[0])) bad.push(`names something not in the facts: "${hit[0]}"`);
    if (start && !vocab.has(hit[0]) && !OPENERS.has(hit[0]) && !SURFACE_OPENER.test(text.slice(hit.index))) bad.push(`opens with a word that could be a name: "${hit[0]}"`);
  }

  // Topics. A word like "return" needs a fact about returning.
  for (const [topic, re] of Object.entries(TOPIC) as [Topic, RegExp][]) {
    if (re.test(text) && !known.some((f) => covers(f, topic, text))) bad.push(`mentions ${topic} without citing a ${topic} fact`);
  }
  for (const surf of SURFACES) {
    if (new RegExp(`\\b${surf}\\b`, "i").test(text) && surf !== m.surface && !known.some((f) => new RegExp(`\\b${surf}\\b`).test(f.text))) bad.push(`mentions ${surf} without a fact about it`);
  }

  // Numbers. Each must be in a cited fact and belong to the player it is attached to.
  for (const n of numbersIn(text)) {
    const owners = known.flatMap((f) => f.nums).filter((x) => norm(x.v) === n.v).map((x) => x.of);
    if (owners.length === 0) { bad.push(`has a number that is not in the cited facts: ${n.v}`); continue; }
    if (owners.includes("both") || (owners.includes("a") && owners.includes("b"))) continue;
    // A score reads from the sentence's subject, any other number from the nearest name before it.
    const who = n.v.includes("–") ? seen[0] : (seen.filter((x) => x.at < n.at).at(-1) ?? seen[0]);
    if (!who) bad.push(`does not say whose number ${n.v} is`);
    else if (!owners.includes(who.side)) bad.push(`gives ${names[who.side]} the other player's number: ${n.v}`);
  }

  // Direction. "X returns better" needs a return fact that favours X.
  let subject: Side | null = null;
  let clauseStart = 0;
  for (const clause of text.split(/([;:,.]\s+|\s+(?:but|while|whereas|and|though|although|yet)\s+)/i)) {
    // "Jovic, who returns better" is about the name just before "who".
    const own = /^who\b/i.test(clause) ? seen.findLast((x) => x.at < clauseStart) : seen.find((x) => x.at >= clauseStart && x.at < clauseStart + clause.length);
    clauseStart += clause.length;
    if (own) subject = own.side;
    const up = UP.test(clause), down = DOWN.test(clause);
    if (!up && !down) continue;
    if (up && down) { bad.push(`compares both ways in one clause: "${clause.trim()}"`); continue; }
    if (NEGATION.test(clause)) { bad.push(`hedges or negates a comparison: "${clause.trim()}"`); continue; }
    if (!subject) { bad.push(`compares without naming who: "${clause.trim()}"`); continue; }
    // "The model favours X" and "the edge goes to X" still point at the name in the clause.
    const claimed: Side = up ? subject : otherSide(subject);
    const topics = (Object.entries(TOPIC) as [Topic, RegExp][]).filter(([, re]) => re.test(clause)).map(([t]) => t);
    const pool = topics.length ? known.filter((f) => topics.some((t) => covers(f, t, clause))) : known;
    const surf = SURFACES.find((x) => new RegExp(`\\b${x}\\b`, "i").test(clause));
    const fit = pool.filter((f) => f.edge === claimed && (!surf || new RegExp(`\\b${surf}\\b`).test(f.text)));
    const against = pool.filter((f) => f.edge !== null && f.edge !== claimed && (!surf || new RegExp(`\\b${surf}\\b`).test(f.text)));
    if (fit.length === 0 || (against.length > 0 && topics.length === 0)) bad.push(`compares the players in a way the cited facts do not show: "${clause.trim()}"`);
    else if (BIG_WORDS.test(clause) && !fit.some((f) => f.big)) bad.push(`overstates a small gap: "${clause.trim()}"`);
  }
  if (BIG_WORDS.test(text) && !known.some((f) => f.big)) bad.push("uses a strong word for a small gap");
  if (CLOSE_WORDS.test(text) && !known.some((f) => f.edge === null || (f.topic === "chance" && !f.big))) bad.push("calls it close when the facts do not");
  return [...new Set(bad)];
}

export function checkTake(t: Take, m: MatchStats, facts: Fact[]): string[] {
  const bad: string[] = [];
  const add = (where: string, s: Sentence, max: number) => bad.push(...checkSentence(s, m, facts, max).map((b) => `${where} ${b}`));
  add("line", t.line, LIMITS.line);
  if (t.favourite.length < 1 || t.favourite.length > 3) bad.push("favourite needs 1 to 3 sentences");
  if (t.underdog.length > 2) bad.push("underdog allows at most 2 sentences");
  t.favourite.forEach((s, i) => add(`favourite[${i}]`, s, LIMITS.sentence));
  t.underdog.forEach((s, i) => add(`underdog[${i}]`, s, LIMITS.sentence));

  // Each case must rest on facts that help it.
  const fav = favourite(m), dog = otherSide(fav);
  const helps = (s: Sentence, side: Side) => s.facts.some((id) => { const f = facts.find((x) => x.id === id); return f && (f.edge === side || f.edge === null || (f.id === "chance" && side === fav)); });
  t.favourite.forEach((s, i) => { if (!helps(s, fav)) bad.push(`favourite[${i}] cites only facts that favour the other player`); });
  t.underdog.forEach((s, i) => { if (!helps(s, dog)) bad.push(`underdog[${i}] cites only facts that favour the other player`); });
  return bad;
}
