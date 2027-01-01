import type { EightDay, Picks } from "@/lib/recap/day";
import { chanceOf, isHotTake, modelPick, otherSide, settle, type PickResult, type Tally } from "@/lib/scoring";
import { REASON_KEYS, type Reason } from "@/lib/takes/reasons";
import type { Tour } from "@/lib/types";

/** One place in a day's eight. Undefined where the fan made no pick. */
export type Slot = PickResult | undefined;

export interface MyDay {
  day: string;
  mine: Slot[];
  /** The model on the matches the fan picked, so both rows cover the same ones. */
  model: Slot[];
  mineTotal: Tally;
  modelTotal: Tally;
}

export interface BestCall {
  winner: string;
  loser: string;
  chance: number;
  points: number;
  day: string;
}

export interface MyRecord {
  mine: Tally;
  model: Tally;
  days: MyDay[];
  hotTakes: { right: number; of: number };
  best: BestCall | null;
  tours: Record<Tour, { right: number; of: number }>;
  /** How the picks with each reason went. */
  reasons: Partial<Record<Reason, { right: number; of: number }>>;
}

const nothing = (): Tally => ({ right: 0, of: 0, points: 0 });

function add(total: Tally, { result, points }: { result: PickResult; points: number }) {
  if (result === "right") total.right++;
  if (result === "right" || result === "wrong") total.of++;
  total.points += points;
}

/** A fan's record beside the model's, on the matches the fan picked. Newest day first. */
export function myRecord(days: EightDay[], picks: Picks, reasons: Record<string, Reason> = {}): MyRecord {
  const record: MyRecord = { mine: nothing(), model: nothing(), days: [], hotTakes: { right: 0, of: 0 }, best: null, tours: { ATP: { right: 0, of: 0 }, WTA: { right: 0, of: 0 } }, reasons: {} };
  for (const d of days) {
    if (!d.matches.some((m) => picks[m.id])) continue;
    const row: MyDay = { day: d.day, mine: [], model: [], mineTotal: nothing(), modelTotal: nothing() };
    for (const m of d.matches) {
      const pick = picks[m.id];
      if (!pick) {
        row.mine.push(undefined);
        row.model.push(undefined);
        continue;
      }
      const mine = settle(m, pick);
      const model = settle(m, modelPick(m));
      row.mine.push(mine.result);
      row.model.push(model.result);
      for (const t of [row.mineTotal, record.mine]) add(t, mine);
      for (const t of [row.modelTotal, record.model]) add(t, model);
      if (mine.result !== "right" && mine.result !== "wrong") continue;
      const right = mine.result === "right" ? 1 : 0;
      record.tours[m.tour].of++;
      record.tours[m.tour].right += right;
      const reason = reasons[m.id];
      if (reason) {
        const so = (record.reasons[reason] ??= { right: 0, of: 0 });
        so.of++;
        so.right += right;
      }
      if (isHotTake(m, pick)) {
        record.hotTakes.of++;
        record.hotTakes.right += right;
      }
      if (right && (!record.best || mine.points > record.best.points))
        record.best = { winner: m[pick].short, loser: m[otherSide(pick)].short, chance: chanceOf(m, pick), points: mine.points, day: d.day };
    }
    record.days.push(row);
  }
  record.days.sort((x, y) => y.day.localeCompare(x.day));
  return record;
}

/** Fewer picks than this on a tour say nothing about which one a fan reads better. */
const MIN_PICKS = 10;

export function betterTour({ tours }: MyRecord): Tour | null {
  const { ATP, WTA } = tours;
  if (ATP.of < MIN_PICKS || WTA.of < MIN_PICKS) return null;
  const gap = ATP.right / ATP.of - WTA.right / WTA.of;
  return gap === 0 ? null : gap > 0 ? "ATP" : "WTA";
}

/** Fewer results than this say nothing about a reason. */
const MIN_RESULTS = 5;

/** The fan's reasons with enough results, the one that is right most often first. */
export const provenReasons = ({ reasons }: Pick<MyRecord, "reasons">) =>
  REASON_KEYS.flatMap((reason) => ((reasons[reason]?.of ?? 0) >= MIN_RESULTS ? [{ reason, ...reasons[reason]! }] : []))
    .sort((x, y) => y.right / y.of - x.right / x.of || y.of - x.of);
