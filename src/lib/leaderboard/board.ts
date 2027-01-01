import "server-only";
import { and, asc, between, eq, lte, max, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { dailyEight, matches, players, predictions, tournaments } from "@/db/schema";
import { modelPick, settle, tally, type Tally } from "@/lib/scoring";
import { outcomeOf } from "@/lib/takes/outcome";
import type { BoardMatch, Side } from "@/lib/types";
import { addDays, weekOf } from "./period";

export type PeriodKey = "week" | "slam";

export interface Row extends Tally {
  rank: number;
  fanName: string;
  you: boolean;
  best?: { picked: string; over: string; points: number };
}

export interface Leaderboard {
  period: PeriodKey;
  /** The slam's name while one is on. Without it there is only the week. */
  slam?: string;
  from: string;
  to: string;
  fans: number;
  top: Row[];
  /** The visitor with one fan above and below. Empty when they are in `top` or have no result yet. */
  around: Row[];
  /** A guest gets the place they would take by signing up. */
  you?: Row;
  model: Tally;
  /** The share of fans with more points than the model, as a whole per cent. */
  aheadOfModel: number;
}

const TOP = 10;

/** The latest day of Daily Takes that has started. The next one opens the evening before, and must not empty the board. */
async function latestDay() {
  const [row] = await db()
    .select({ day: max(dailyEight.day) })
    .from(dailyEight)
    .innerJoin(matches, eq(matches.id, dailyEight.matchId))
    .where(lte(matches.startsAt, sql`now()`));
  return row.day ?? undefined;
}

/** The slam being played on a day. Its two draws are separate tournaments. */
async function slamOn(day: string) {
  const [row] = await db()
    .select({ name: tournaments.name })
    .from(dailyEight)
    .innerJoin(matches, eq(matches.id, dailyEight.matchId))
    .innerJoin(tournaments, eq(tournaments.id, matches.tournamentId))
    .where(and(eq(dailyEight.day, day), eq(tournaments.grandSlam, true)))
    .limit(1);
  return row?.name;
}

async function eightsIn(where: SQL | undefined) {
  const a = alias(players, "player_a");
  const b = alias(players, "player_b");
  const rows = await db()
    .select({ match: matches, day: dailyEight.day, chanceA: predictions.chanceA, tour: a.tour, a: { id: a.id, name: a.name, short: a.short }, b: { id: b.id, name: b.name, short: b.short } })
    .from(dailyEight)
    .innerJoin(matches, eq(matches.id, dailyEight.matchId))
    .innerJoin(tournaments, eq(tournaments.id, matches.tournamentId))
    .innerJoin(predictions, eq(predictions.matchId, matches.id))
    .innerJoin(a, eq(a.id, matches.playerA))
    .innerJoin(b, eq(b.id, matches.playerB))
    .where(where)
    .orderBy(asc(dailyEight.day), asc(dailyEight.position));
  return rows.map(({ match, chanceA, tour, a, b }): BoardMatch => ({ id: match.id, tour, round: match.round, bestOf: match.bestOf as 3 | 5, a, b, chanceA, why: "", outcome: outcomeOf(match) }));
}

type Total = { rank: number; user_id: string; fan_name: string | null; listed: boolean; right: number; of: number; points: number; best_match: string | null; best_side: Side | null; fans: number; ahead: number };

/**
 * Only the Daily Takes count, so every fan plays the same matches. Most points first, then
 * most right picks; fans level on both share a rank.
 */
export async function leaderboard(wanted: PeriodKey, userId?: string): Promise<Leaderboard | undefined> {
  const day = await latestDay();
  if (!day) return undefined;
  const slam = await slamOn(day);
  const period = slam ? wanted : "week";
  // A slam's main draw lasts about two weeks, and slams are at least three weeks apart. The dates pick
  // out this one, because a source can name the two draws differently.
  const { from, to } = period === "week" ? weekOf(day) : { from: addDays(day, -20), to: day };
  const eights = await eightsIn(and(between(dailyEight.day, from, to), period === "slam" ? eq(tournaments.grandSlam, true) : undefined));

  // scoring.ts settles each side of each match here, so the database never needs its own copy of the rules.
  const settled = eights.flatMap((match) =>
    (["a", "b"] as const).flatMap((side) => {
      const { result, points } = settle(match, side);
      return result === "right" || result === "wrong" ? [{ match_id: match.id, side, points, right: result === "right" }] : [];
    }),
  );
  const model = tally(eights, modelPick);
  const empty = { period, slam, from, to, fans: 0, top: [], around: [], model, aheadOfModel: 0 };
  if (!settled.length) return empty;

  const { rows } = await db().execute<Total>(sql`
    with settled as (
      select * from jsonb_to_recordset(${JSON.stringify(settled)}::jsonb) as s(match_id text, side text, points int, "right" boolean)
    ), totals as (
      select p.user_id, sum(s.points)::int as points, (count(*) filter (where s."right"))::int as "right", count(*)::int as "of",
        (array_agg(p.match_id order by s.points desc, p.match_id) filter (where s."right"))[1] as best_match,
        (array_agg(s.side order by s.points desc, p.match_id) filter (where s."right"))[1] as best_side
      from picks p join settled s on s.match_id = p.match_id and s.side = p.side::text
      group by p.user_id
    ), listed as (
      select t.*, f.fan_name, rank() over (order by t.points desc, t."right" desc)::int as rank,
        row_number() over (order by t.points desc, t."right" desc, lower(f.fan_name))::int as place
      from totals t join fan_profiles f on f.user_id = t.user_id and f.on_leaderboard
    ), you as (
      select t.*, (select count(*)::int + 1 from listed l where (l.points, l."right") > (t.points, t."right")) as rank
      from totals t where t.user_id = ${userId ?? ""}
    ), counts as (
      select count(*)::int as fans, (count(*) filter (where points > ${model.points}))::int as ahead from listed
    )
    select l.rank, l.user_id, l.fan_name, true as listed, l."right", l."of", l.points, l.best_match, l.best_side, c.fans, c.ahead
    from listed l cross join counts c
    where l.place <= ${TOP} or l.place between (select place - 1 from listed where user_id = ${userId ?? ""}) and (select place + 1 from listed where user_id = ${userId ?? ""})
    union all
    select y.rank, y.user_id, null, false, y."right", y."of", y.points, y.best_match, y.best_side, c.fans, c.ahead
    from you y cross join counts c where not exists (select 1 from listed where user_id = y.user_id)
    order by listed desc, rank, fan_name`);

  const byId = new Map(eights.map((match) => [match.id, match]));
  const toRow = (row: Total): Row => {
    const match = row.best_match ? byId.get(row.best_match) : undefined;
    const side = row.best_side;
    return {
      rank: row.rank,
      fanName: row.fan_name ?? "You",
      you: row.user_id === userId,
      right: row.right,
      of: row.of,
      points: row.points,
      best: match && side ? { picked: match[side].short, over: match[side === "a" ? "b" : "a"].short, points: settle(match, side).points } : undefined,
    };
  };
  const listed = rows.filter((row) => row.listed).map(toRow);
  const you = rows.filter((row) => row.user_id === userId).map(toRow)[0];
  const fans = rows[0]?.fans ?? 0;
  // `listed` is the top, then the fans around the visitor. They run together when the visitor is just below the top.
  const top = listed.slice(0, TOP);
  const inTop = top.some((row) => row.you);
  const at = listed.findIndex((row) => row.you);
  const around = you && !inTop ? (at >= 0 ? listed.slice(Math.max(at - 1, TOP), at + 2) : [you]) : [];
  return { ...empty, fans, top, around, you, aheadOfModel: fans ? Math.round((100 * (rows[0]?.ahead ?? 0)) / fans) : 0 };
}
