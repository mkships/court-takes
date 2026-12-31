import { beforeEach, expect, it, vi } from "vitest";
import { players, rankings } from "@/db/schema";
import { disagreement } from "@/lib/rankings/compare";
import { parseRanking } from "@/lib/rankings/fetch";
import { dueList, planRankings } from "@/lib/rankings/plan";
import { syncRankings } from "@/lib/rankings/store";
import { emptyTables, testDb } from "./helpers/db";

vi.mock("@/db", async () => ({ db: () => testDb }));

const list = (day: string, order: number[]) => ({
  data: order.map((id, i) => ({ date: `${day}T00:00:00.000Z`, position: i + 1, point: 9000 - i, player: { id, name: `Player Number${"abcdefghij"[id % 10]}${"abcdefghijklm"[Math.floor(id / 10)]}`, countryAcr: "ESP" } })),
  hasNextPage: true,
});
const ids = Array.from({ length: 120 }, (_, i) => i + 1);
const at = (s: string) => new Date(s);

it("expects a new list on the Tuesday after each Monday", () => {
  expect(dueList(at("2027-01-04T12:00:00Z"))).toBe("2026-12-28");
  expect(dueList(at("2027-01-05T06:00:00Z"))).toBe("2027-01-04");
  expect(dueList(at("2027-01-10T23:00:00Z"))).toBe("2027-01-04");
});

it("asks once a week, waits after a try and leaves requests for the matches", () => {
  const now = at("2027-01-05T07:00:00Z");
  const held = { ATP: "2026-12-28", WTA: "2026-12-28" };
  expect(planRankings(held, [], now, 50)).toEqual(["ATP", "WTA"]);
  expect(planRankings({ ...held, ATP: "2027-01-04" }, [], now, 50)).toEqual(["WTA"]);
  expect(planRankings({ ATP: "2027-01-04", WTA: "2027-01-04" }, [], now, 50)).toEqual([]);
  expect(planRankings(held, [at("2027-01-05T06:00:00Z")], now, 50)).toEqual([]);
  expect(planRankings(held, [at("2027-01-05T06:00:00Z")], at("2027-01-06T07:00:00Z"), 50)).toEqual(["ATP", "WTA"]);
  expect(planRankings(held, Array(6).fill(at("2027-01-05T06:00:00Z")), at("2027-01-09T07:00:00Z"), 50)).toEqual([]);
  expect(planRankings(held, [], now, 13)).toEqual([]);
});

it("turns down a list with a gap near the top", () => {
  expect(parseRanking(list("2027-01-04", ids))?.rows).toHaveLength(120);
  expect(parseRanking({ data: list("2027-01-04", ids).data.slice(20) })).toBeNull();
  expect(parseRanking({})).toBeNull();
});

it("says where the two lists part, and only when they do", () => {
  const elo = [{ name: "B", position: 1, rank: 2 }, { name: "A", position: 2, rank: 1 }, { name: "C", position: 3, rank: 21 }];
  expect(disagreement([{ name: "A", position: 1 }], elo)).toEqual(["The ranking has A first. Elo has B.", "C is 3rd by Elo and 21st in the ranking."]);
  expect(disagreement([{ name: "B", position: 1 }], elo.slice(0, 2))).toEqual(["B is first on both lists."]);
});

beforeEach(emptyTables);

it("stores the lists, links the players we know and remembers who moved", async () => {
  await testDb.insert(players).values({ id: "atp-1", tour: "ATP", name: "Player Numberba", short: "Numberba", country: "ESP" });
  let day = "2026-12-28";
  let order = ids;
  const asked: string[] = [];
  const fetcher = async (url: string | URL | Request) => {
    asked.push(new URL(String(url)).pathname);
    return new Response(JSON.stringify(list(day, order)));
  };
  expect(await syncRankings("key", at("2026-12-31T12:00:00Z"), fetcher)).toEqual({ requests: 2, saved: ["ATP", "WTA"], problems: [] });
  expect((await syncRankings("key", at("2026-12-31T13:00:00Z"), fetcher)).requests).toBe(0);
  [day, order] = ["2027-01-04", [2, 1, ...ids.slice(2)]];
  await syncRankings("key", at("2027-01-05T07:00:00Z"), fetcher);
  const rows = await testDb.select().from(rankings);
  expect(rows.find((r) => r.sourceId === "atp-1")).toMatchObject({ position: 2, before: 1, playerId: "atp-1", asOf: "2027-01-04" });
  expect(rows.find((r) => r.sourceId === "wta-1")).toMatchObject({ position: 2, before: 1, playerId: null });
  expect(asked).toHaveLength(4);
});
