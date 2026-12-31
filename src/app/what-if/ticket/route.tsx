import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import type { Side, Surface } from "@/lib/types";
import { fromQuery, inSets, percentFor, playedFor, shortName, sideName, ticketNumber } from "@/lib/what-if/matchup";
import { loadMatchups } from "@/lib/what-if/players";

// The picture can't read globals.css. Keep these the same as --ticket, --ticket-ink and --court-edge there.
const COLOURS: Record<Surface, { paper: string; ink: string; edge: string; place: string }> = {
  hard: { paper: "#c3d5ee", ink: "#1a2f5e", edge: "#274b99", place: "On hard court" },
  clay: { paper: "#f0c6ac", ink: "#5b2412", edge: "#8a442b", place: "On clay" },
  grass: { paper: "#caddbd", ink: "#1e3d25", edge: "#36613c", place: "On grass" },
};

const font = (weight: 500 | 900) => readFile(join(process.cwd(), `src/app/what-if/ticket/Besley-${weight}.ttf`));

/** The ticket as a picture, for the preview card of a shared link. */
export async function GET(request: NextRequest) {
  const query = Object.fromEntries(request.nextUrl.searchParams);
  const { tries, find } = await loadMatchups(query.a ?? "", query.b ?? "");
  if (!tries.length) return new Response("No players yet", { status: 404 });
  const matchup = fromQuery(query, find, tries[0]);
  const { surface, ticket, take } = matchup;
  const { sets, winner } = playedFor(matchup);
  const chance = percentFor(matchup);
  const favourite: Side | undefined = chance === 50 ? undefined : chance > 50 ? "a" : "b";
  const { paper, ink, edge, place } = COLOURS[surface];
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
    <div style={{ display: "flex", width: "100%", height: "100%", padding: 44, background: edge, color: ink, fontFamily: "Besley", fontWeight: 500 }}>
      <div style={{ position: "relative", display: "flex", flex: 1, background: paper }}>
        <div style={{ display: "flex", flexDirection: "column", width: 780, margin: 18, padding: "18px 28px", border: `3px solid ${ink}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", paddingBottom: 12, borderBottom: line, fontSize: 26, fontWeight: 900 }}>
            <div style={{ display: "flex" }}>What If</div>
            <div style={{ display: "flex" }}>{place}</div>
          </div>
          {row("a")}
          {row("b")}
          <div style={{ display: "flex", fontSize: 38, fontWeight: 900, paddingTop: 16 }}>{`${sideName(matchup, winner)} ${inSets(sets.length)}`}</div>
        </div>
        <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "space-between", padding: "30px 24px 26px 26px", borderLeft: `3px dashed ${ink}` }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {fact("Model’s Take", favourite ? `${sideName(matchup, favourite)} ${Math.max(chance, 100 - chance)}%` : "Too close to call")}
            {fact("My take", take ? sideName(matchup, take) : "Undecided")}
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 20, lineHeight: 1.4 }}>
            <div style={{ display: "flex" }}>{`No. ${ticketNumber(ticket)}`}</div>
            <div style={{ display: "flex" }}>Admits one argument</div>
            <div style={{ display: "flex", marginTop: 10, fontWeight: 900 }}>CourtTakes</div>
            <div style={{ display: "flex" }}>Simulated, not a real result</div>
          </div>
        </div>
        <div style={{ display: "flex", position: "absolute", top: -15, left: 801, width: 30, height: 30, borderRadius: 15, background: edge }} />
        <div style={{ display: "flex", position: "absolute", bottom: -15, left: 801, width: 30, height: 30, borderRadius: 15, background: edge }} />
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
