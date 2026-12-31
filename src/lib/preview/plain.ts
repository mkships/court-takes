// The preview without AI: used when the check fails twice, the budget is spent or the API is down.

import type { Side } from "../types.ts";
import { favourite, onSurface, otherSide, type Fact, type MatchStats } from "./facts.ts";
import type { Sentence, Take } from "./check.ts";

const ORDER = ["return", "serve", "form", "last_results", "h2h_surface", "h2h", "last_meeting"];

export function plainTake(m: MatchStats, facts: Fact[]): Take {
  const fav = favourite(m), dog = otherSide(fav);
  const get = (id: string) => facts.find((f) => f.id === id);
  const pick = (side: Side) => ORDER.map(get).filter((f): f is Fact => f?.edge === side);
  const whole = (f: Fact): Sentence => ({ text: f.text, facts: [f.id] });
  const N = m[fav].short, D = m[dog].short;
  const verb = (id: string) => (id === "serve" ? "serves better" : "returns better");

  const f = pick(fav)[0], d = pick(dog)[0];
  let line: Sentence = { text: `The model leans ${N}.`, facts: ["chance"] };
  if (get("chance")!.edge === null) line = { text: "Nearly even.", facts: ["chance"] };
  else if (f && d && ["serve", "return"].includes(f.id) && ["serve", "return"].includes(d.id)) line = { text: `${N} ${verb(f.id)}, ${D} ${verb(d.id)}.`, facts: [f.id, d.id] };
  else if (f && ["serve", "return"].includes(f.id)) line = { text: `${N} ${verb(f.id)} on ${onSurface(m.surface)}.`, facts: [f.id] };
  else if (f?.id === "form") line = { text: `${N} has the better recent form.`, facts: ["form"] };
  else if (f?.id.startsWith("h2h")) line = { text: `${N} leads their meetings.`, facts: [f.id] };

  const why = pick(fav).slice(0, 2).map(whole);
  return { line, favourite: why.length ? why : [whole(get("chance")!)], underdog: pick(dog).slice(0, 2).map(whole) };
}
