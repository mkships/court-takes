import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import type { Side, Surface } from "@/lib/types";
import { fromQuery, inSets, isPlayed, percentFor, playedFor, shortName, sideName, stubName, ticketNumber } from "@/lib/what-if/matchup";
import { loadMatchups } from "@/lib/what-if/players";

// The picture can't read globals.css. Keep these the same as --soft and the --ticket colours there.
const PAGE = "#f3f6fb";
const PAPER = "#f4ecd8";
const COLOURS: Record<Surface, { band: string; second: string; ink: string; number: string; court: string }> = {
  hard: { band: "#2a62a8", second: "#5f8f4e", ink: "#16335f", number: "#2a62a8", court: "Hard court" },
  clay: { band: "#b04a25", second: "#0e4b38", ink: "#4d2112", number: "#b04a25", court: "Clay court" },
  grass: { band: "#1d6b3d", second: "#4a2a7a", ink: "#12381f", number: "#4a2a7a", court: "Grass court" },
};
const LENGTHS = { 3: "Best of three", 5: "Best of five" };

const font = (weight: 500 | 900) => readFile(join(process.cwd(), `src/app/what-if/ticket/Besley-${weight}.ttf`));

/** The ticket as a picture, for the preview card of a shared link. */
export async function GET(request: NextRequest) {
  const query = Object.fromEntries(request.nextUrl.searchParams);
  const { tries, find } = await loadMatchups(query.a ?? "", query.b ?? "");
  if (!tries.length) return new Response("No players yet", { status: 404 });
  const matchup = fromQuery(query, find, tries[0]);
  const { surface, bestOf, take } = matchup;
  // A match that is still to play gets a ticket with nothing on it.
  const played = isPlayed(matchup) ? { ...playedFor(matchup), number: ticketNumber(matchup.ticket) } : undefined;
  const sets = played?.sets ?? [];
  const chance = percentFor(matchup);
  const favourite: Side | undefined = chance === 50 ? undefined : chance > 50 ? "a" : "b";
  const { band, second, ink, number, court } = COLOURS[surface];
  const line = `1px solid ${ink}`;

  const row = (side: Side) => {
    const { era } = matchup[side];
    const name = shortName(matchup, side);
    const rival = side === "a" ? "b" : "a";
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flex: 1, borderBottom: line }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: name.length > 14 ? 38 : name.length > 9 ? 54 : 74, lineHeight: 1.05, fontWeight: 900, letterSpacing: "-0.015em" }}>{name}</div>
          <div style={{ display: "flex", fontSize: 24, marginTop: 4 }}>{era.label}</div>
        </div>
        <div style={{ display: "flex" }}>
          {sets.map((set, i) => (
            <div key={i} style={{ position: "relative", display: "flex", justifyContent: "center", width: 62, fontSize: 62, fontWeight: set[side] > set[rival] ? 900 : 500 }}>
              {set[side]}
              {set.tiebreak !== undefined && set[side] < set[rival] ? <div style={{ display: "flex", position: "absolute", top: 0, right: -6, fontSize: 24 }}>{set.tiebreak}</div> : null}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const fact = (label: string, value: string) => (
    <div style={{ display: "flex", flexDirection: "column", marginBottom: 20 }}>
      <div style={{ display: "flex", fontSize: 22 }}>{label}</div>
      <div style={{ display: "flex", fontSize: 30, lineHeight: 1.15, fontWeight: 900 }}>{value}</div>
    </div>
  );

  const picture = (
    <div style={{ display: "flex", width: "100%", height: "100%", padding: 44, background: PAGE, color: ink, fontFamily: "Besley", fontWeight: 500 }}>
      <div style={{ position: "relative", display: "flex", flex: 1, background: PAPER }}>
        <div style={{ display: "flex", flexDirection: "column", width: 816 }}>
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", padding: "20px 40px 18px", background: band, borderBottom: `10px solid ${second}`, color: PAPER }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 26, fontWeight: 900 }}>CourtTakes</div>
              <div style={{ display: "flex", fontSize: 76, lineHeight: 1, fontWeight: 900, letterSpacing: "-0.02em" }}>What If</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", fontSize: 24, lineHeight: 1.35, paddingBottom: 4 }}>
              <div style={{ display: "flex" }}>{court}</div>
              <div style={{ display: "flex" }}>{LENGTHS[bestOf]}</div>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "0 40px 22px" }}>
            {row("a")}
            {row("b")}
            <div style={{ display: "flex", fontSize: 38, fontWeight: 900, paddingTop: 16 }}>{played ? `${sideName(matchup, played.winner)} ${inSets(sets.length)}` : "Who wins?"}</div>
          </div>
        </div>
        <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "space-between", padding: "34px 24px 26px 26px", borderLeft: `3px dashed ${ink}` }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {fact("CourtTake", !played ? "After your pick" : favourite ? `${stubName(matchup, favourite)} ${Math.max(chance, 100 - chance)}%` : "Too close to call")}
            {fact("My take", take ? stubName(matchup, take) : played ? "No pick" : "Still to pick")}
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 18, lineHeight: 1.4 }}>
            {played ? <div style={{ display: "flex", fontSize: 24, fontWeight: 900, color: number }}>{`No. ${played.number}`}</div> : null}
            <div style={{ display: "flex", marginTop: 8 }}>Simulated match, not a real result.</div>
          </div>
        </div>
        <div style={{ display: "flex", position: "absolute", top: -15, left: 801, width: 30, height: 30, borderRadius: 15, background: PAGE }} />
        <div style={{ display: "flex", position: "absolute", bottom: -15, left: 801, width: 30, height: 30, borderRadius: 15, background: PAGE }} />
      </div>
    </div>
  );

  const [medium, black] = await Promise.all([font(500), font(900)]);
  return new ImageResponse(picture, {
    width: 1200,
    height: 630,
    fonts: [
      { name: "Besley", data: medium, weight: 500, style: "normal" },
      { name: "Besley", data: black, weight: 900, style: "normal" },
    ],
  });
}
