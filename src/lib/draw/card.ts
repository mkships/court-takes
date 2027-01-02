import type { DrawCard, CardData } from "../share/data.ts";
import { startWith } from "../take-text.ts";
import { chanceText } from "../titles/view.ts";
import { decodeCalls, firstOf, isBye, roundsOf, sidesOf } from "./bracket.ts";
import { modelDraw, reachOf, slotsOf } from "./model.ts";
import { isHot } from "./score.ts";
import { boldCalls, reaches } from "./takes.ts";
import type { FanDraw, FanDrawEvent } from "./types.ts";

/** What a shared draw shows. Null for a link that means nothing. */
export function drawCard(event: FanDrawEvent, draw: FanDraw, code: string): CardData | null {
  const slots = slotsOf(draw);
  const places = slots.length;
  const calls = decodeCalls(slots, code);
  if (!calls) return null;
  const model = modelDraw(draw);
  const reach = reachOf(draw);
  const who = (place: number) => {
    const p = draw.places[place];
    return typeof p === "object" ? { id: p.id, name: p.name, short: startWith(p.short) } : { id: `place-${place}`, name: "Qualifier", short: "Qualifier" };
  };
  const final = places - 2;
  const champion = calls[final]!;
  const semis = firstOf(places, roundsOf(places) - 2);
  const loserOf = (match: number) => sidesOf(places, calls, match).find((p) => p !== calls[match])!;
  // The round each of them gets to is the match they win before they lose.
  const other = (place: number, wonAt: number, where: string): DrawCard["others"][number] => ({ player: who(place), short: who(place).short, where, hot: isHot(model, wonAt, place) });
  const quarter = (place: number) => calls.indexOf(place, firstOf(places, roundsOf(places) - 3));
  const bold = boldCalls(slots, calls, model, reach)[0];
  return {
    kind: "draw",
    day: draw.tour === "ATP" ? "Men’s draw" : "Women’s draw",
    event: event.name,
    surface: draw.surface,
    champion: { ...who(champion), chance: chanceText(reach[champion].at(-1)!) },
    others: [
      other(loserOf(final), calls.indexOf(loserOf(final), semis), "Final"),
      ...[semis, semis + 1].map((m) => other(loserOf(m), quarter(loserOf(m)), "Semifinal")),
    ],
    hot: calls.filter((c, m) => !isBye(slots, m) && isHot(model, m, c)).length,
    ...(bold ? { bold: { line: `${who(bold.place).short} ${bold.match === final ? "wins the title" : reaches(places, bold.match)}`, chance: chanceText(bold.chance) } } : {}),
  };
}
