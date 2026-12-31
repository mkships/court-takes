import { describe, expect, it } from "vitest";
import { winChance } from "@/lib/elo";
import { careerEras, yearsLabel } from "@/lib/what-if/eras";
import { drawTicket, fromQuery, isPlayed, outlookFor, percentFor, playedFor, shortName, sideName, stubName, TICKETS, toQuery, type EraPlayer, type Matchup, type Pick } from "@/lib/what-if/matchup";

const level = (elo: number) => ({ overall: elo, hard: elo, clay: elo, grass: elo });

function player(id: string, name: string, ...elos: [label: string, elo: number][]): EraPlayer {
  return {
    id,
    tour: id.startsWith("atp") ? "ATP" : "WTA",
    name,
    short: name.split(" ").at(-1)!,
    eras: elos.map(([label, elo]) => ({ id: `${id}-${label.startsWith("Peak") ? "peak" : label.toLowerCase()}`, label, ratings: level(elo) })),
  };
}

const roger = player("atp-1", "Roger Federer", ["Peak, 2006–07", 2500], ["2017", 2300]);
const carlos = player("atp-2", "Carlos Alcaraz", ["Peak, 2025–26", 2400], ["Now", 2390]);
const serena = player("wta-1", "Serena Williams", ["Peak, 2003–04", 2600]);
const venus = player("wta-2", "Venus Williams", ["Peak, 2001–02", 2580]);
const everyone = [roger, carlos, serena, venus];

const pick = (p: EraPlayer, i = 0): Pick => ({ player: p, era: p.eras[i] });
const find = (id: string) => everyone.flatMap((p) => p.eras.map((era) => ({ player: p, era }))).find((x) => x.era.id === id);
const base = { a: pick(roger), b: pick(carlos), surface: "grass", bestOf: 5, ticket: 4219 } satisfies Matchup;
/** The same match before anyone has picked. */
const open: Matchup = { ...base, ticket: undefined };

describe("a matchup", () => {
  it("shows the ratings model's own chance", () => {
    const full = (elo: number) => ({ overall: { elo, matches: 1 }, hard: { elo, matches: 1 }, clay: { elo, matches: 1 }, grass: { elo, matches: 1 } });
    const chance = winChance(full(2500), full(2400), { tour: "ATP", surface: "grass", bestOf: 5 });
    expect(percentFor(base)).toBe(Math.round(chance * 100));
    expect(outlookFor(base).winChance).toBeCloseTo(chance, 6);
  });

  it("still plays when one player is far better", () => {
    const weak = pick(player("atp-9", "A Beginner", ["2001", 1200]));
    const lopsided = { ...base, b: weak };
    expect(percentFor(lopsided)).toBe(99);
    expect(playedFor(lopsided).sets.length).toBeGreaterThanOrEqual(3);
  });
});

describe("the address", () => {
  it("brings back the same matchup and the same score", () => {
    const shared = { ...base, a: pick(roger, 1), surface: "clay", bestOf: 3, ticket: 731, take: "b" } satisfies Matchup;
    const opened = fromQuery(Object.fromEntries(new URLSearchParams(toQuery(shared))), find, open);
    expect(opened).toEqual(shared);
    expect(isPlayed(opened) && playedFor(opened)).toEqual(playedFor(shared));
  });

  it("says nothing of the result before the match is played", () => {
    const waiting: Matchup = { ...open, surface: "clay", take: "a" };
    expect(toQuery(waiting)).toBe("a=atp-1-peak&b=atp-2-peak&surface=clay&sets=5");
    const opened = fromQuery(Object.fromEntries(new URLSearchParams(toQuery(waiting))), find, open);
    expect(opened).toEqual({ ...open, surface: "clay" });
    expect(isPlayed(opened)).toBe(false);
  });

  it("has no pick without a ticket", () => {
    expect(fromQuery({ a: "atp-1-peak", b: "atp-2-peak", take: "a" }, find, open).take).toBeUndefined();
  });

  it("falls back when players are unknown, from two tours or the same", () => {
    for (const [a, b] of [["atp-1-peak", "nobody"], ["atp-1-peak", "wta-1-peak"], ["atp-1-peak", "atp-1-peak"]]) {
      expect(fromQuery({ a, b, no: "12", take: "a" }, find, open)).toEqual(open);
    }
  });

  it("ignores nonsense in the rest", () => {
    expect(fromQuery({ surface: "ice", sets: "4", no: "-1", take: ["a", "b"] }, find, open)).toEqual(open);
    expect(fromQuery({ a: "atp-1-peak", b: "atp-2-peak", no: "12345678" }, find, open).ticket).toBeUndefined();
  });
});

describe("a new ticket", () => {
  it("is never the one just played", () => {
    expect(drawTicket(undefined, 0)).toBe(0);
    expect(drawTicket(0, 0)).toBe(1);
    expect(drawTicket(TICKETS - 1, 0.9999999)).toBe(0);
    expect(drawTicket(7, 0.5)).toBe(TICKETS / 2);
  });
});

describe("names", () => {
  it("keeps to the years on a ticket's stub when a player meets himself", () => {
    const himself = { a: pick(roger), b: pick(roger, 1) };
    expect([stubName(himself, "a"), stubName(himself, "b")]).toEqual(["2006–07", "2017"]);
    expect(stubName(base, "b")).toBe("Alcaraz");
  });

  it("adds an initial for two players with one surname", () => {
    const sisters = { a: pick(serena), b: pick(venus) };
    expect([shortName(sisters, "a"), shortName(sisters, "b")]).toEqual(["S. Williams", "V. Williams"]);
    expect(shortName(base, "a")).toBe("Federer");
  });

  it("adds the years when a player meets themselves", () => {
    const self = { a: pick(roger), b: pick(roger, 1) };
    expect([sideName(self, "a"), sideName(self, "b")]).toEqual(["Federer 2006–07", "Federer 2017"]);
  });
});

describe("the years a player can be picked from", () => {
  const season = (year: number) => ({ id: `atp-1-${year}`, kind: "season" as const, season: year, startsOn: `${year}-01-05`, wins: 60, losses: 9, endsOn: `${year}-11-10`, ...level(2000) });
  const peak = { id: "atp-1-peak", kind: "peak" as const, season: null, startsOn: "2006-08-07", wins: 60, losses: 9, endsOn: "2007-08-05", ...level(2500) };

  it("puts the peak first, then now, then the latest season", () => {
    const eras = careerEras("atp-1", [season(2006), season(2007), peak], { asOf: "2026-05-25", lastPlayed: "2026-05-25", ...level(2100) });
    expect(eras.map((e) => e.label)).toEqual(["Peak, 2006–07", "Now", "2007", "2006"]);
  });

  it("leaves out now for players who have stopped", () => {
    expect(careerEras("atp-1", [peak], { asOf: "2026-05-25", lastPlayed: "2025-02-01", ...level(2100) }).map((e) => e.label)).toEqual(["Peak, 2006–07"]);
  });

  it("writes years the short way", () => {
    expect([yearsLabel("2013-01-01", "2013-12-30"), yearsLabel("1999-06-01", "2000-05-20")]).toEqual(["2013", "1999–2000"]);
  });
});
