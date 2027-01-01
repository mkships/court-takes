import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import type { Side, Surface } from "@/lib/types";
import { fromQuery, inSets, isPlayed, outlookFor, percentFor, playedFor, shortName, sideName, stubName, ticketNumber } from "@/lib/what-if/matchup";
import { howOften } from "@/lib/what-if/story";
import { loadMatchups } from "@/lib/what-if/players";

// The picture can't read globals.css. Keep these the same as --soft and the --ticket colours there.
const PAGE = "#f3f6fb";
const CHALK = "#fffaf0";
const COLOURS: Record<Surface, { paper: string; ink: string; court: string }> = {
  hard: { paper: "#1c70ae", ink: "#0f3f66", court: "Hard court" },
  clay: { paper: "#b64f27", ink: "#6b2a10", court: "Clay court" },
  grass: { paper: "#2a6b3b", ink: "#17401f", court: "Grass court" },
};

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
  const { paper, ink, court } = COLOURS[surface];
  const line = `2px solid ${CHALK}`;

  const row = (side: Side) => {
    const { era } = matchup[side];
    const name = shortName(matchup, side);
    const rival = side === "a" ? "b" : "a";
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flex: 1, padding: "0 28px", borderTop: line }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: name.length > 14 ? 32 : name.length > 9 ? 46 : 62, lineHeight: 1.05, fontWeight: 900, letterSpacing: "-0.02em" }}>{name}</div>
          <div style={{ display: "flex", fontSize: 24, marginTop: 4 }}>{era.label}</div>
        </div>
        <div style={{ display: "flex" }}>
          {Array.from({ length: bestOf }, (_, i) => {
            const set = sets[i];
            const won = set && set[side] > set[rival];
            return (
              <div key={i} style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", width: 70, height: 84, marginLeft: 8, border: line, background: won ? CHALK : paper, color: won ? ink : CHALK, fontSize: 52, fontWeight: won ? 900 : 500 }}>
                {set ? set[side] : ""}
                {set && set.tiebreak !== undefined && !won ? <div style={{ display: "flex", position: "absolute", top: 2, right: 6, fontSize: 20 }}>{set.tiebreak}</div> : null}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const fact = (label: string, value: string) => (
    <div style={{ display: "flex", flexDirection: "column", marginTop: 22 }}>
      <div style={{ display: "flex", fontSize: 22 }}>{label}</div>
      <div style={{ display: "flex", fontSize: 30, lineHeight: 1.15, fontWeight: 900 }}>{value}</div>
    </div>
  );

  const picture = (
    <div style={{ display: "flex", width: "100%", height: "100%", padding: 40, background: PAGE, color: CHALK, fontFamily: "Besley", fontWeight: 500 }}>
      <div style={{ position: "relative", display: "flex", flex: 1, background: paper }}>
        <div style={{ display: "flex", width: 830, padding: 14 }}>
          <div style={{ display: "flex", flex: 1, padding: 4, border: line }}>
            <div style={{ display: "flex", flex: 1, flexDirection: "column", border: line }}>
              <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", padding: "16px 28px" }}>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <div style={{ display: "flex", fontSize: 26, fontWeight: 900 }}>CourtTakes</div>
                  <div style={{ display: "flex", fontSize: 76, lineHeight: 1, fontWeight: 900, letterSpacing: "-0.02em" }}>What If</div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", fontSize: 24, lineHeight: 1.35 }}>
                  <div style={{ display: "flex" }}>{court}</div>
                  <div style={{ display: "flex" }}>{`Best of ${bestOf}`}</div>
                </div>
              </div>
              {row("a")}
              {row("b")}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "space-between", padding: "32px 24px 26px 28px", borderLeft: `4px dashed ${CHALK}` }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 40, lineHeight: 1.1, fontWeight: 900 }}>{played ? `${sideName(matchup, played.winner)} ${inSets(sets.length)}` : "Who wins?"}</div>
            {played ? <div style={{ display: "flex", fontSize: 22, lineHeight: 1.25, marginTop: 8 }}>{howOften(played, bestOf, outlookFor(matchup))}</div> : null}
            {played ? fact("CourtTake AI", favourite ? `${stubName(matchup, favourite)} ${Math.max(chance, 100 - chance)}%` : "Too close to call") : null}
            {played ? fact("My take", take ? stubName(matchup, take) : "No pick") : null}
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 18, lineHeight: 1.4 }}>
            {played ? <div style={{ display: "flex", fontSize: 24, fontWeight: 900 }}>{`No. ${played.number}`}</div> : null}
            <div style={{ display: "flex" }}>Simulated match, not a real result.</div>
          </div>
        </div>
        <div style={{ display: "flex", position: "absolute", top: -17, left: 815, width: 34, height: 34, borderRadius: 17, background: PAGE }} />
        <div style={{ display: "flex", position: "absolute", bottom: -17, left: 815, width: 34, height: 34, borderRadius: 17, background: PAGE }} />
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
