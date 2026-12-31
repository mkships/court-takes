import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { ArchiveMatch, Biography } from "../scripts/archive";
import { readRecent } from "../scripts/tennismylife";

// Invented players and results.
const folder = mkdtempSync(join(tmpdir(), "tml-"));
afterAll(() => rmSync(folder, { recursive: true }));

const COLUMNS = "tourney_id,tourney_name,surface,tourney_level,tourney_date,match_num,winner_id,winner_name,winner_ioc,winner_age,loser_id,loser_name,loser_ioc,loser_age,score,best_of,round";
writeFileSync(
  join(folder, "2026.csv"),
  `\uFEFF${COLUMNS}
2026-1,Old Town,Clay,250,20260518,1,AA01,Minsoo Park,KOR,25,BB02,Ivo Test,CRO,30,6-4 6-3,3,F
2026-2,New Town,Grass,500,20260609,1,BB02,Ivo Test,SRB,30,CC03,Juan Lopez,ESP,20.000,6-1 6-1,3,SF
2026-2,New Town,Grass,500,20260608,2,AA01,Minsoo Park,KOR,25,DD04,Nobody Known,PRT,,6-2 6-2,3,SF
2026-2,New Town,Grass,500,20260610,3,AA01,Minsoo Park,KOR,25,BB02,Ivo Test,SRB,30,W/O,3,F
2026-3,Next Gen ATP Finals,Hard,A,20261209,1,AA01,Minsoo Park,KOR,25,BB02,Ivo Test,SRB,30,4-1 4-1 4-1,5,F
`,
);

const player = (id: string, name: string, country: string) => ({ id, name, country });
const archive: ArchiveMatch[] = [
  {
    tour: "ATP", tournamentId: "2026-0001", tournament: "Old Town", date: "2026-05-18", surface: "clay", level: "A", round: "F", bestOf: 3,
    winner: player("atp-1", "Min Soo Park", "KOR"), loser: player("atp-2", "Ivo Test", "CRO"), score: "6-4 6-3", walkover: false, season: 2026,
  },
];
const bio = (first: string, last: string, country: string, bornOn: string | null): Biography => ({ first, last, country, bornOn });
const people = new Map([
  ["atp-1", bio("Min Soo", "Park", "KOR", null)],
  ["atp-2", bio("Ivo", "Test", "CRO", null)],
  ["atp-3", bio("Juan", "Lopez", "ESP", "1990-01-01")],
  ["atp-4", bio("Juan", "Lopez Garcia", "ESP", "2006-06-12")],
]);

describe("readRecent", () => {
  const { matches, unknown } = readRecent(folder, "ATP", archive, people);

  it("adds only tournaments that began after the archive's last one, and no Next Gen Finals", () => {
    expect(matches.map((m) => m.tournament)).toEqual(["New Town", "New Town", "New Town"]);
  });

  it("dates every match by the tournament's first day, in the order they were played", () => {
    expect(matches.map((m) => m.date)).toEqual(["2026-06-08", "2026-06-08", "2026-06-08"]);
    expect(matches.map((m) => m.score)).toEqual(["6-2 6-2", "6-1 6-1", "W/O"]);
    expect(matches[2].walkover).toBe(true);
  });

  it("uses the archive's names for the levels", () => {
    expect(matches[0].level).toBe("A");
  });

  it("finds our ids through different spellings, and tells namesakes apart by birthday", () => {
    expect(matches[2].winner.id).toBe("atp-1");
    expect(matches[1].loser.id).toBe("atp-4");
  });

  it("gives a player who is not in the archive an id of their own", () => {
    expect(matches[0].loser).toMatchObject({ id: "atp-tml-DD04", country: "POR" });
    expect(unknown).toEqual(["Nobody Known"]);
  });

  it("keeps the archive's nationality for players it knows", () => {
    expect(matches[1].winner.country).toBe("CRO");
  });
});
