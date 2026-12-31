import type { CSSProperties, ReactNode } from "react";
import { word } from "@/lib/recap/day";
import type { Surface } from "@/lib/types";
import { resultHeadline, type CardData, type CardPick } from "./data";

/**
 * The picture a fan posts. next/og draws it, not a browser: flexbox only, no CSS variables,
 * so these are the Day colours of src/app/globals.css written out. Keep the two in step.
 */
export type CardSize = "wide" | "tall";

export const CARD_SIZES: Record<CardSize, { width: number; height: number }> = {
  wide: { width: 1200, height: 630 },
  tall: { width: 1080, height: 1350 },
};

const COURTS: Record<Surface, { apron: string; court: string }> = {
  hard: { apron: "#274B99", court: "#3A6CC9" },
  clay: { apron: "#8A442B", court: "#A8583B" },
  grass: { apron: "#36613C", court: "#47794D" },
};
const INK = "#122443";
const DEEP = "#152C57";
const LIME = "#DCEF67";
const LINE = "rgba(255,255,255,.5)";
const SEAM = "M5 4.4c4.2 4 4.2 11.2 0 15.2M19 4.4c-4.2 4-4.2 11.2 0 15.2";

const row = (s: CSSProperties = {}): CSSProperties => ({ display: "flex", boxSizing: "border-box", alignItems: "center", ...s });
const col = (s: CSSProperties = {}): CSSProperties => ({ display: "flex", boxSizing: "border-box", flexDirection: "column", ...s });
const big = (size: number, s: CSSProperties = {}): CSSProperties => ({ display: "flex", fontFamily: "ArchivoCondensed", fontWeight: 800, fontSize: size, lineHeight: 1, whiteSpace: "nowrap", ...s });

/** A full ball with a tick is right, an empty one with a cross is wrong, a dash is void. */
export function Mark({ right, size }: { right: boolean | null; size: number }) {
  if (right)
    return (
      <svg width={size} height={size} viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="11" fill={LIME} />
        <path d="M6.8 12.4l3.6 3.6 6.8-7.6" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="10.2" fill="none" stroke="#FFFFFF" strokeWidth="1.6" />
      <path d={right === null ? "M7.5 12h9" : "M8.2 8.2l7.6 7.6M15.8 8.2l-7.6 7.6"} fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function Ball({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="10.6" fill={LIME} stroke={INK} strokeWidth="1.6" />
      <path d={SEAM} fill="none" stroke={INK} strokeWidth="1.5" />
    </svg>
  );
}

function Wordmark({ size }: { size: number }) {
  return (
    <div style={row({ alignItems: "flex-end" })}>
      <div style={big(size)}>CourtTakes</div>
      <div style={{ width: size * 0.32, height: size * 0.32, borderRadius: size, background: LIME, marginLeft: size * 0.12, marginBottom: size * 0.14 }} />
    </div>
  );
}

/** Shrink long names so they never leave their box. Condensed Archivo averages about 0.46em a letter. */
const fit = (text: string, max: number, width: number) => Math.min(max, Math.floor(width / (text.length * 0.47)));

/** Half a court seen from above, with the net at the inner edge. */
function Half({ side, w, h, bg, children }: { side: "l" | "r"; w: number; h: number; bg: string; children: ReactNode }) {
  const alley = Math.round(h * 0.09);
  const service = Math.round(w * 0.38);
  const outer = side === "l" ? { left: service } : { right: service };
  const inner = side === "l" ? { right: 0 } : { left: 0 };
  return (
    <div style={{ display: "flex", position: "relative", width: w, height: h, background: bg }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: alley, height: 3, background: LINE }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: alley, height: 3, background: LINE }} />
      <div style={{ position: "absolute", top: alley, bottom: alley, width: 3, background: LINE, ...outer }} />
      <div style={{ display: "flex", position: "absolute", top: alley, bottom: alley, width: w - service, ...inner }}>{children}</div>
    </div>
  );
}

function ScoreCourt({ w, h, you, model, court }: { w: number; h: number; you: number; model: number; court: string }) {
  const half = (w - 6) / 2 - 3;
  const win = you > model;
  const cell = (label: string, n: number, strong: boolean) => (
    <div style={col({ width: "100%", alignItems: "center", justifyContent: "center" })}>
      <div style={{ display: "flex", fontSize: h * 0.085, fontWeight: 600 }}>{label}</div>
      <div style={big(h * 0.6, { marginTop: h * 0.02, color: strong ? LIME : "#FFFFFF" })}>{String(n)}</div>
    </div>
  );
  return (
    <div style={row({ width: w, height: h, border: "3px solid #FFFFFF", position: "relative" })}>
      <Half side="l" w={half} h={h - 6} bg={win ? DEEP : court}>{cell("My Takes", you, win)}</Half>
      <div style={{ width: 6, height: h + 22, marginTop: -11, marginBottom: -11, background: "#FFFFFF" }} />
      <Half side="r" w={half} h={h - 6} bg={court}>{cell("Model’s Take", model, false)}</Half>
    </div>
  );
}

function Header({ data, tall }: { data: CardData; tall: boolean }) {
  return (
    <div style={row({ justifyContent: "space-between", width: "100%", fontSize: tall ? 32 : 26, fontWeight: 500 })}>
      <Wordmark size={tall ? 52 : 42} />
      <div style={{ display: "flex" }}>{`${data.day}, ${data.event}`}</div>
    </div>
  );
}

/** Names share the space that is left, so a long pair shrinks together instead of wrapping. */
function PickRow({ p, h, last, result, w }: { p: CardPick; h: number; last: boolean; result: boolean; w: number }) {
  const hot = !result && p.chance < 50;
  const over = `over ${p.over}`;
  const natural = p.pick.length * h * 0.6 * 0.47 + over.length * h * 0.33 * 0.56;
  const k = Math.min(1, (w - h * 2.65) / natural);
  return (
    <div style={row({ height: h, width: w, padding: `0 ${h * 0.26}px`, borderBottom: last ? "none" : "2px solid rgba(255,255,255,.3)" })}>
      {result ? <Mark right={p.right} size={h * 0.44} /> : <Ball size={h * 0.36} />}
      <div style={big(h * 0.6 * k, { marginLeft: h * 0.22 })}>{p.pick}</div>
      <div style={{ display: "flex", fontSize: h * 0.33 * k, fontWeight: 500, marginLeft: h * 0.16, whiteSpace: "nowrap" }}>{over}</div>
      <div style={big(h * 0.5, { marginLeft: "auto", color: hot ? LIME : "#FFFFFF" })}>{result ? (p.right === null ? "void" : p.right ? `+${p.points}` : "0") : String(p.points)}</div>
    </div>
  );
}

/** "3 Hot Takes" in the same yellow as their points. A Hot Take is a pick the model gives under 50%. */
function HotCount({ picks, size }: { picks: CardPick[]; size: number }) {
  const n = picks.filter((p) => p.chance < 50).length;
  if (!n) return null;
  return <div style={{ display: "flex", fontSize: size, fontWeight: 600, color: LIME, whiteSpace: "nowrap" }}>{`${n} Hot Take${n > 1 ? "s" : ""}`}</div>;
}

function Result({ data, tall }: { data: Extract<CardData, { kind: "result" }>; tall: boolean }) {
  const { picks, right, of, points, modelRight } = data;
  const c = COURTS[data.surface];
  const line = resultHeadline(picks);
  if (tall)
    return (
      <div style={col({ width: "100%", height: "100%", justifyContent: "space-between" })}>
        <Header data={data} tall />
        <ScoreCourt w={968} h={330} you={right} model={modelRight} court={c.court} />
        <div style={col({ width: 968, background: c.court, border: "3px solid #FFFFFF" })}>
          {picks.map((p, i) => <PickRow key={i} p={p} h={78} w={962} last={i === picks.length - 1} result />)}
        </div>
        <div style={row({ width: "100%", justifyContent: "space-between", alignItems: "flex-end" })}>
          <div style={row({ alignItems: "flex-end" })}>
            <div style={big(120)}>{points.toLocaleString("en-GB")}</div>
            <div style={{ display: "flex", fontSize: 32, fontWeight: 600, marginLeft: 14, marginBottom: 12 }}>points</div>
          </div>
          <div style={col({ alignItems: "flex-end", fontSize: 32, fontWeight: 600, marginBottom: 12 })}>
            <div style={{ display: "flex", marginTop: 4 }}>Think you’d beat me?</div>
          </div>
        </div>
      </div>
    );
  return (
    <div style={col({ width: "100%", height: "100%", justifyContent: "space-between" })}>
      <Header data={data} tall={false} />
      <ScoreCourt w={1112} h={330} you={right} model={modelRight} court={c.court} />
      <div style={row({ width: "100%", justifyContent: "space-between" })}>
        <div style={col()}>
          <div style={big(fit(line, 50, 700))}>{line}</div>
          <div style={row({ fontSize: 26, fontWeight: 500, marginTop: 14 })}>
            {`${right} of ${of} right for ${points.toLocaleString("en-GB")} points`}
          </div>
        </div>
        <div style={row({ width: 4 * 46 + 3 * 10, flexWrap: "wrap", justifyContent: "flex-end", gap: 10 })}>
          {picks.map((p, i) => <Mark key={i} right={p.right} size={46} />)}
        </div>
      </div>
    </div>
  );
}

function Picks({ data, tall }: { data: Extract<CardData, { kind: "picks" }>; tall: boolean }) {
  const { picks } = data;
  const c = COURTS[data.surface];
  const n = picks.length;
  const total = picks.reduce((n, p) => n + p.points, 0);
  const foot = `points if ${n === 1 ? "it is" : `all ${word(n)} are`} right`;
  if (tall)
    return (
      <div style={col({ width: "100%", height: "100%", justifyContent: "space-between" })}>
        <Header data={data} tall />
        <div style={row({ width: "100%", justifyContent: "space-between", alignItems: "flex-end" })}>
          <div style={big(132)}>My Takes</div>
          <div style={{ display: "flex", marginBottom: 14 }}><HotCount picks={picks} size={40} /></div>
        </div>
        <div style={col({ width: 968, background: c.court, border: "3px solid #FFFFFF" })}>
          {picks.map((p, i) => <PickRow key={i} p={p} h={98} w={962} last={i === n - 1} result={false} />)}
        </div>
        <div style={row({ width: "100%", justifyContent: "space-between", alignItems: "flex-end" })}>
          <div style={col()}>
            <div style={big(120)}>{total.toLocaleString("en-GB")}</div>
            <div style={{ display: "flex", fontSize: 30, fontWeight: 500, marginTop: 4 }}>{foot}</div>
          </div>
          <div style={col({ alignItems: "flex-end", fontSize: 36, fontWeight: 600 })}>
            <div style={{ display: "flex", marginTop: 4 }}>Think I’m wrong?</div>
          </div>
        </div>
      </div>
    );
  const half = Math.ceil(n / 2);
  return (
    <div style={col({ width: "100%", height: "100%", justifyContent: "space-between" })}>
      <Header data={data} tall={false} />
      <div style={row({ width: 1112, background: c.court, border: "3px solid #FFFFFF", alignItems: "stretch" })}>
        {[picks.slice(0, half), picks.slice(half)].map((list, k) => (
          <div key={k} style={col({ width: 553, borderLeft: k ? "6px solid #FFFFFF" : "none" })}>
            {list.map((p, i) => <PickRow key={i} p={p} h={84} w={k ? 547 : 553} last={i === list.length - 1} result={false} />)}
          </div>
        ))}
      </div>
      <div style={row({ width: "100%", justifyContent: "space-between", alignItems: "flex-end" })}>
        <div style={row({ alignItems: "flex-end" })}>
          <div style={big(82)}>My Takes</div>
          <div style={{ display: "flex", marginLeft: 20, marginBottom: 8 }}><HotCount picks={picks} size={28} /></div>
        </div>
        <div style={row({ alignItems: "flex-end" })}>
          <div style={col({ alignItems: "flex-end", fontSize: 26, fontWeight: 500, marginRight: 16, marginBottom: 6 })}>
            <div style={{ display: "flex" }}>{foot}</div>
          </div>
          <div style={big(82)}>{total.toLocaleString("en-GB")}</div>
        </div>
      </div>
    </div>
  );
}

function Upset({ data, tall }: { data: Extract<CardData, { kind: "upset" }>; tall: boolean }) {
  const c = COURTS[data.surface];
  const w = tall ? 968 : 1112, h = tall ? 760 : 330;
  const inner = w - 6;
  const fans = data.fansCalled === null ? "The favourite went out." : data.fansCalled < 1 ? "Almost no Fan Takes had it." : `${data.fansCalled}% of Fan Takes had it.`;
  return (
    <div style={col({ width: "100%", height: "100%", justifyContent: "space-between" })}>
      <Header data={data} tall={tall} />
      {tall ? <div style={big(120)}>Upset of the day</div> : null}
      <div style={{ display: "flex", boxSizing: "border-box", position: "relative", width: w, height: h, border: "3px solid #FFFFFF", background: c.court, flexDirection: tall ? "column" : "row" }}>
        <div style={col({ width: tall ? inner : inner * 0.36, height: tall ? "50%" : "100%", background: DEEP, alignItems: "center", justifyContent: "center" })}>
          <div style={big(tall ? 280 : 190, { color: LIME })}>{`${data.chance}%`}</div>
          <div style={{ display: "flex", fontSize: tall ? 32 : 25, fontWeight: 600, marginTop: 8 }}>was the model’s chance</div>
        </div>
        <div style={col({ width: tall ? inner : inner * 0.64, height: tall ? "50%" : "100%", padding: tall ? "0 44px" : "0 40px", justifyContent: "center" })}>
          <div style={big(fit(data.winner, tall ? 150 : 124, inner * (tall ? 0.9 : 0.56)))}>{data.winner}</div>
          <div style={{ display: "flex", fontSize: tall ? 42 : 34, fontWeight: 600, marginTop: 10 }}>{`beat ${data.loser}`}</div>
          <div style={{ display: "flex", fontSize: tall ? 42 : 34, fontWeight: 500, marginTop: 8, gap: tall ? 26 : 20 }}>{data.score.map((set, i) => <div key={i} style={{ display: "flex" }}>{set}</div>)}</div>
        </div>
      </div>
      <div style={row({ width: "100%", justifyContent: "space-between", alignItems: "flex-end" })}>
        <div style={big(tall ? 64 : 56)}>{tall ? fans : "Upset of the day"}</div>
        <div style={col({ alignItems: "flex-end", fontSize: tall ? 30 : 26, fontWeight: 500 })}>
          <div style={{ display: "flex" }}>{tall ? "Did you?" : fans}</div>
        </div>
      </div>
    </div>
  );
}

export function ShareCard({ data, size }: { data: CardData; size: CardSize }) {
  const tall = size === "tall";
  return (
    <div style={{ display: "flex", boxSizing: "border-box", width: "100%", height: "100%", padding: tall ? "52px 56px" : "36px 44px", background: COURTS[data.surface].apron, color: "#FFFFFF", fontFamily: "Archivo" }}>
      {data.kind === "result" ? <Result data={data} tall={tall} /> : data.kind === "picks" ? <Picks data={data} tall={tall} /> : <Upset data={data} tall={tall} />}
    </div>
  );
}
