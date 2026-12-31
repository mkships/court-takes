// Writes one match preview: facts in, checked text out. Run once per match and store the result.

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { checkTake, LIMITS, type Take } from "./check.ts";
import { buildFacts, favourite, otherSide, type Fact, type MatchStats } from "./facts.ts";
import { plainTake } from "./plain.ts";

export const MODEL = "claude-sonnet-5-6";
/** Twice the price. Only steps in when MODEL is down or declines. */
export const FALLBACK = "claude-opus-5-6";
/** MK's limit for a calendar month, in US dollars. */
export const MONTHLY_LIMIT_USD = 20;

/** Only for `npm run previews:compare`. */
export const CHEAPEST = "claude-haiku-5-5";
export type Model = typeof MODEL | typeof FALLBACK | typeof CHEAPEST;
// US dollars per million tokens. Checked on 2026-12-31 at platform.claude.com/docs/en/about-claude/pricing
const PRICE: Record<Model, { input: number; cacheWrite: number; cacheRead: number; output: number }> = {
  [MODEL]: { input: 2, cacheWrite: 2.5, cacheRead: 0.1, output: 10 },
  [FALLBACK]: { input: 4, cacheWrite: 5, cacheRead: 0.2, output: 20 },
  [CHEAPEST]: { input: 0.1, cacheWrite: 0.125, cacheRead: 0.01, output: 0.5 },
};

const Sentence = z.object({ text: z.string(), facts: z.array(z.string()) });
const Schema = z.object({ line: Sentence, favourite: z.array(Sentence), underdog: z.array(Sentence) });

export const SYSTEM = `You write match previews for CourtTakes, a free tennis site for fans who enjoy arguing about who will win. A ratings model has already made the prediction. You explain it, and you give the other side its best case.

You get a numbered list of facts about one match. They are everything you know. You may remember other things about these players. Leave them out, because they may be out of date and readers cannot check them on the page.

Write three things:
- line: the reason in one short sentence for the match list, at most ${LIMITS.line} characters. It sits beside both players' win chances, so do not repeat the percentages.
- favourite: 2 or 3 sentences on why the model leans towards its favourite. Use 1 if the facts only support 1.
- underdog: 1 or 2 sentences with the best honest case for the other player. Leave it empty if no fact supports one.

Each sentence is at most ${LIMITS.sentence} characters, makes one point, and lists the ids of the facts it uses. A program checks every sentence against those facts and rejects the preview if anything does not match, so:
- Copy numbers exactly as the facts give them, in digits. Do not add, subtract, round or average them, and do not write "half", "twice" or "most".
- Name the player each number or comparison is about, in the same sentence. Use the names as given.
- Say one player is better at something only when a fact marked as favouring that player shows it. Facts marked level favour nobody.
- Keep words like "far", "clearly" and "easily" for facts marked large.
- Do not mention injuries, fitness, nerves, tactics, shots, crowds, titles, age, betting or anything else the facts do not cover.
- State comparisons directly, without "not", "if" or "might".

Write like a well-informed friend: plain words, short sentences, specific. Lead with what decides the match. No hype, no exclamation marks, no questions.

Example facts:
[chance] The model gives Alvarez 64% and Brandt 36% in this match on clay. (favours Alvarez, large)
[h2h] Brandt leads Alvarez 2–1 in their meetings. (favours Brandt)
[return] Alvarez wins 46% of return points on clay and Brandt wins 41%, over the last 52 weeks. (favours Alvarez)
[form] Alvarez has won 6 of the last 10 matches and Brandt 7 of the last 10. (level)

Example answer:
{"line":{"text":"Alvarez returns better, though Brandt leads their meetings.","facts":["return","h2h"]},"favourite":[{"text":"Alvarez wins 46% of return points on clay, and Brandt wins 41%.","facts":["return"]}],"underdog":[{"text":"Brandt leads their meetings 2–1.","facts":["h2h"]},{"text":"Brandt has also won 7 of the last 10 matches.","facts":["form"]}]}`;

export function userPrompt(m: MatchStats, facts: Fact[]): string {
  const fav = m[favourite(m)].short;
  const mark = (f: Fact) => (f.edge ? `favours ${m[f.edge].short}${f.big ? ", large" : ""}` : "level");
  const dog = otherSide(favourite(m));
  const compared = new Set(["chance", "surface", "h2h", "form", "results", "serve", "return"]);
  return [
    `${m.a.short} v ${m.b.short}. ${m.tour}, ${m.event}, ${m.round.toLowerCase()}, on ${m.surface}. The model's favourite is ${fav}.`,
    "",
    ...facts.map((f) => `[${f.id}] ${f.text}${compared.has(f.topic) ? ` (${mark(f)})` : ""}`),
    ...(facts.some((f) => f.edge === dog) ? [] : ["", `No fact favours ${m[dog].short}, so leave underdog empty.`]),
  ].join("\n");
}

export interface Preview {
  stats: MatchStats; // stored with the text, so the page and the text always agree
  take: Take;
  source: "ai" | "plain";
  model: string | null;
  costUsd: number;
  rejected: string[]; // why earlier attempts failed, for the log
}

export function costOf(u: Anthropic.Usage, model: Model): number {
  const price = PRICE[model];
  return ((u.input_tokens * price.input) + ((u.cache_creation_input_tokens ?? 0) * price.cacheWrite)
    + ((u.cache_read_input_tokens ?? 0) * price.cacheRead) + (u.output_tokens * price.output)) / 1e6;
}

export interface Budget { spentUsd: number; limitUsd: number } // this calendar month
type Client = Pick<Anthropic, "messages">;

/** Without a client the text is plain. `only` tries one model and never switches. */
export async function writePreview(client: Client | null, m: MatchStats, budget: Budget, only?: Model): Promise<Preview> {
  const facts = buildFacts(m);
  const rejected: string[] = [];
  let costUsd = 0;
  const start = (): Anthropic.MessageParam[] => [{ role: "user", content: userPrompt(m, facts) }];
  let messages = start();
  let model: Model = only ?? MODEL;
  let attempt = 0;
  // Starts over, because one model cannot read the other's thinking.
  const switchToFallback = () => { model = FALLBACK; messages = start(); attempt = 0; };

  while (client && attempt < 2) {
    if (budget.spentUsd + costUsd >= budget.limitUsd) { rejected.push("monthly budget reached"); break; }
    let res: Anthropic.Message;
    try {
      res = await client.messages.create({
        model,
        max_tokens: 4000,
        output_config: { effort: "low", format: zodOutputFormat(Schema) },
        system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
        messages,
      });
    } catch (e) {
      // The SDK has already retried. Bad keys and bad requests must surface; an outage must not.
      if (e instanceof Anthropic.APIConnectionError || e instanceof Anthropic.RateLimitError || e instanceof Anthropic.InternalServerError) {
        rejected.push(`${model} unavailable: ${e.message}`);
        if (only || model === FALLBACK) break;
        switchToFallback();
        continue;
      }
      throw e;
    }
    costUsd += costOf(res.usage, model);
    attempt++;
    if (res.stop_reason !== "end_turn") {
      rejected.push(`${model} stopped with ${res.stop_reason}`);
      if (!only && model === MODEL) switchToFallback();
      continue;
    }

    const text = res.content.findLast((b) => b.type === "text")?.text ?? "";
    let take: Take | null = null;
    try { take = Schema.parse(JSON.parse(text)); } catch { rejected.push("did not match the schema"); }
    if (!take) continue;
    const bad = checkTake(take, m, facts);
    if (bad.length === 0) return { stats: m, take, source: "ai", model, costUsd, rejected };
    rejected.push(...bad);
    messages.push(
      { role: "assistant", content: res.content },
      { role: "user", content: `The check rejected this preview:\n${bad.map((b) => `- ${b}`).join("\n")}\nWrite the whole preview again with these fixed.` },
    );
  }
  return { stats: m, take: plainTake(m, facts), source: "plain", model: null, costUsd, rejected };
}
