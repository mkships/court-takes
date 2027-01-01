import { Fragment, isValidElement, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { SITE_URL } from "@/lib/site";
import type { Surface } from "@/lib/types";
import type { CardData, CardFace, CardPick } from "./data";

/**
 * The picture a fan posts. next/og draws it, not a browser: flexbox only, no CSS variables,
 * so these are the Day colours of src/app/globals.css written out. Keep the two in step.
 */
export type CardSize = "wide" | "tall";
/** Photo data by player id. */
type Photos = Record<string, string>;

export const CARD_SIZES: Record<CardSize, { width: number; height: number }> = {
  wide: { width: 1200, height: 630 },
  tall: { width: 1080, height: 1350 },
};
/** The space around everything, and the white sheet with the picks or the photos. */
const PAD = { wide: 44, tall: 60 };
const SHEET = { wide: 726, tall: 960 };

const PAGE = "#FFFFFF";
const SOFTER = "#E8EEF7";
const LINE = "#E4E9F1";
const INK = "#14213A";
const MUTED = "#58647A";
const RIGHT = "#2F8556";
const FLAME = "#D9532C";
const BALL = "#CED25A";
const BALL_SHADE = "#B3B748";
const BALL_SEAM = "#FBFBF0";
const COURTS: Record<Surface, string> = { hard: "#3A6CC9", clay: "#A8583B", grass: "#47794D" };
const EDGES: Record<Surface, string> = { hard: "#274B99", clay: "#8A442B", grass: "#36613C" };
/** Small words on the court. */
const CHALK = "rgba(255,255,255,0.82)";

const row = (s: CSSProperties = {}): CSSProperties => ({ display: "flex", boxSizing: "border-box", alignItems: "center", ...s });
const col = (s: CSSProperties = {}): CSSProperties => ({ display: "flex", boxSizing: "border-box", flexDirection: "column", ...s });
const text = (fontSize: number, s: CSSProperties = {}): CSSProperties => ({ display: "flex", fontSize, lineHeight: 1.25, whiteSpace: "nowrap", ...s });
const big = (fontSize: number, s: CSSProperties = {}): CSSProperties => text(fontSize, { fontWeight: 700, lineHeight: 1, letterSpacing: fontSize * -0.035, ...s });

/** Shrink long words so they never leave their box. Bold Archivo averages about 0.56em a letter, medium a little less. */
const fit = (words: string, max: number, width: number) => Math.min(max, Math.floor(width / (words.length * 0.57)));

const plural = (n: number, one: string) => `${n.toLocaleString("en-GB")} ${one}${n === 1 ? "" : "s"}`;

/** One of the site's own icons. next/og knows no CSS variables, currentColor or Fragments in a drawing, so they are filled in here. */
function CardIcon({ name, size, color = INK }: { name: IconName; size: number; color?: string }) {
  const paints: Record<string, string> = { currentColor: color, "var(--flame)": FLAME, "var(--ball)": BALL, "var(--court)": COURTS[name as Surface] };
  const draw = (node: ReactNode): ReactNode[] => {
    if (Array.isArray(node)) return node.flatMap(draw);
    if (!isValidElement(node)) return [];
    const { children, ...props } = node.props as { children?: ReactNode } & Record<string, unknown>;
    if (node.type === Fragment) return draw(children);
    const painted = Object.fromEntries(Object.entries(props).map(([key, value]) => [key, paints[value as string] ?? value]));
    const Shape = node.type as "g";
    return [<Shape key={JSON.stringify(props)} {...painted}>{draw(children)}</Shape>];
  };
  const svg = Icon({ name, size }) as ReactElement<{ children: ReactNode }>;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      {draw(svg.props.children)}
    </svg>
  );
}

/** Words with their icon in front, sized to the words. */
function Labelled({ icon, size, style, children }: { icon?: IconName; size: number; style?: CSSProperties; children: string }) {
  return (
    <div style={text(size, { alignItems: "center", gap: size * 0.28, ...style })}>
      {icon && <CardIcon name={icon} size={Math.round(size * 1.12)} color={style?.color as string} />}
      {children}
    </div>
  );
}

/** A full green circle with a tick is right, an empty one with a cross is wrong, a dash is void. */
function Mark({ right, size }: { right: boolean | null; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="12" fill={PAGE} />
      <circle cx="12" cy="12" r="9.6" fill={right ? RIGHT : PAGE} stroke={right ? RIGHT : MUTED} strokeWidth="1.5" />
      <path
        d={right ? "M7.4 12.3l3.2 3.2 6-6.8" : right === null ? "M8 12h8" : "M8.8 8.8l6.4 6.4M15.2 8.8l-6.4 6.4"}
        fill="none"
        stroke={right ? PAGE : MUTED}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Face({ player, photos, w, h = w, radius = w * 0.2, faded }: { player: CardFace; photos: Photos; w: number; h?: number; radius?: number; faded?: boolean }) {
  const src = photos[player.id];
  const words = player.name.split(" ");
  const initials = (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
  return (
    <div style={row({ width: w, height: h, flexShrink: 0, borderRadius: radius, overflow: "hidden", justifyContent: "center", background: SOFTER, opacity: faded ? 0.45 : 1 })}>
      {/* eslint-disable-next-line @next/next/no-img-element -- next/og draws plain images only */}
      {src ? <img src={src} alt="" width={w} height={h} style={{ objectFit: "cover", objectPosition: "50% 35%" }} /> : <div style={big(Math.min(w, h) * 0.34, { color: MUTED })}>{initials}</div>}
    </div>
  );
}

/**
 * What makes it a card and not a screenshot: the ground it lies on is the corner of a court in the colour of the surface,
 * with a ball on the line. The words stay on the run-off, so no line passes behind them.
 */
function Ground({ surface, size }: { surface: Surface; size: CardSize }) {
  const { width, height } = CARD_SIZES[size];
  const [x, y, r, line] = size === "tall" ? [742, 292, 74, 11] : [318, 246, 42, 8];
  const alley = r * 2.1;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", top: 0, left: 0 }}>
      <rect width={width} height={height} fill={EDGES[surface]} />
      <g transform={`translate(${x} ${y}) rotate(14)`}>
        <rect x="0" y="-900" width="1600" height="900" fill={COURTS[surface]} />
        <path d={`M0 -900V0H1600M${alley} -900V0`} fill="none" stroke={PAGE} strokeWidth={line} />
      </g>
      <g transform={`translate(${x - r * 0.5} ${y - r * 0.72}) rotate(-24) scale(${r / 11}) translate(-11 -11)`}>
        <circle cx="11" cy="11" r="11" fill={BALL} />
        <path d="M20.2 5a11 11 0 0 1-15.2 15.2A13.5 13.5 0 0 0 20.2 5z" fill={BALL_SHADE} />
        <path d="M4.6 2.6C8.2 7 8.2 15 4.6 19.4M17.4 2.6C13.8 7 13.8 15 17.4 19.4" fill="none" stroke={BALL_SEAM} strokeWidth="1.2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** Whose card it is and which day, always first and always quiet. */
function Masthead({ data, tall }: { data: CardData; tall: boolean }) {
  const when = tall ? `${data.event}, ${data.day.replace(/^(Practice|Men|Women)/, (w) => w.toLowerCase())}` : data.event;
  return (
    <div style={col()}>
      <div style={big(tall ? 44 : 34)}>CourtTakes</div>
      <div style={text(tall ? fit(when, 30, 690) : 23, { marginTop: tall ? 20 : 14, maxWidth: tall ? 690 : 262, whiteSpace: tall ? "nowrap" : "normal", color: CHALK })}>{when}</div>
      {!tall && <div style={text(23, { marginTop: 2, color: CHALK })}>{data.day}</div>}
    </div>
  );
}

/** A number and, with air between them, what it counts. */
function Stat({ n, label, size, small, icon }: { n: string; label: string; size: number; small: number; icon?: IconName }) {
  return (
    <div style={col()}>
      <div style={row({ gap: size * 0.16 })}>
        {icon && <CardIcon name={icon} size={Math.round(size * 0.72)} color={PAGE} />}
        <div style={big(size)}>{n}</div>
      </div>
      <div style={text(small, { marginTop: small * 0.5, color: CHALK })}>{label}</div>
    </div>
  );
}

/** Fine print. A card travels without the footer, so it says where the photographers are credited. */
function Credit({ tall }: { tall: boolean }) {
  return <div style={text(tall ? 17 : 14, { color: CHALK })}>{`*Photo credits: ${new URL(SITE_URL).host}/credits`}</div>;
}

/** The white sheet that lies on the court. */
const Sheet = ({ tall, children }: { tall: boolean; children: ReactNode }) => (
  <div style={col({ width: SHEET[tall ? "tall" : "wide"], flexShrink: 0, borderRadius: tall ? 32 : 26, overflow: "hidden", background: PAGE, color: INK })}>{children}</div>
);

/** Player and opponent share the space beside the number, so a long pair shrinks instead of wrapping. */
function PickRow({ p, photos, w, h, first, result }: { p: CardPick; photos: Photos; w: number; h: number; first: boolean; result: boolean }) {
  const hot = p.chance < 50;
  const face = h * 0.76;
  const space = w - face - h * 1.35 - (result ? h * 0.65 : 0);
  const over = `${hot ? "Hot Take over" : "over"} ${p.over}`;
  return (
    <div style={row({ width: w, height: h, borderTop: `2px solid ${first ? PAGE : LINE}` })}>
      {result && (
        <div style={{ display: "flex", marginRight: h * 0.18 }}>
          <Mark right={p.right} size={h * 0.44} />
        </div>
      )}
      <Face player={p.player} photos={photos} w={face} />
      <div style={col({ marginLeft: h * 0.2 })}>
        <div style={big(fit(p.pick, h * 0.38, space), { lineHeight: 1.15 })}>{p.pick}</div>
        <Labelled icon={hot ? "hotTake" : undefined} size={fit(over, h * 0.27, hot ? space - h * 0.34 : space)} style={{ color: MUTED }}>
          {over}
        </Labelled>
      </div>
      <div style={big(h * 0.38, { marginLeft: "auto", color: result && !p.right ? MUTED : INK })}>{!result ? String(p.points) : p.right === null ? "Void" : p.right ? `+${p.points}` : "0"}</div>
    </div>
  );
}

/** The picks, one under the other. A short day gets the same rows and a shorter sheet. */
function PickSheet({ picks, photos, tall, result }: { picks: CardPick[]; photos: Photos; tall: boolean; result: boolean }) {
  const x = tall ? 36 : 28;
  return (
    <Sheet tall={tall}>
      <div style={col({ padding: `${tall ? 14 : 7}px ${x}px` })}>
        {picks.map((p, i) => (
          <PickRow key={i} p={p} photos={photos} w={SHEET[tall ? "tall" : "wide"] - 2 * x} h={tall ? (result ? 81 : 87) : 66} first={i === 0} result={result} />
        ))}
      </div>
    </Sheet>
  );
}

/** Tall: the title on top, the sheet, then the numbers. Wide: words on the left and the sheet on the right. */
function Layout({ data, tall, title, sheet, foot, ask, credit }: { data: CardData; tall: boolean; title: ReactNode; sheet: ReactNode; foot: ReactNode; ask: string; credit: boolean }) {
  if (tall)
    return (
      <div style={col({ width: "100%", height: "100%", justifyContent: "space-between" })}>
        <Masthead data={data} tall />
        {title}
        {sheet}
        <div style={row({ width: "100%", justifyContent: "space-between", alignItems: "flex-end" })}>
          {foot}
          <div style={col({ alignItems: "flex-end" })}>
            <div style={big(38, { marginBottom: 22 })}>{ask}</div>
            {credit && <Credit tall />}
          </div>
        </div>
      </div>
    );
  return (
    <div style={row({ width: "100%", height: "100%", justifyContent: "space-between" })}>
      <div style={col({ height: "100%", justifyContent: "space-between" })}>
        <Masthead data={data} tall={false} />
        <div style={col()}>
          {title}
          <div style={{ display: "flex", margin: "26px 0 22px" }}>{foot}</div>
          {credit && <Credit tall={false} />}
        </div>
      </div>
      {sheet}
    </div>
  );
}

type Props<K extends CardData["kind"]> = { data: Extract<CardData, { kind: K }>; tall: boolean; photos: Photos };
const some = (photos: Photos) => Object.keys(photos).length > 0;

function Result({ data, tall, photos }: Props<"result">) {
  const { picks, right, points, modelRight } = data;
  const [size, small] = tall ? [140, 32] : [104, 23];
  return (
    <Layout
      data={data}
      tall={tall}
      title={
        <div style={row({ gap: tall ? 90 : 44 })}>
          <Stat n={String(right)} label="My Takes" size={size} small={small} />
          <Stat n={String(modelRight)} label="CourtTake AI" size={size} small={small} />
        </div>
      }
      sheet={<PickSheet picks={picks} photos={photos} tall={tall} result />}
      foot={
        <div style={row({ gap: tall ? 14 : 10 })}>
          <CardIcon name="points" size={tall ? 48 : 34} color={PAGE} />
          <div style={big(tall ? 60 : 40)}>{plural(points, "point")}</div>
        </div>
      }
      ask="Think you’d beat me?"
      credit={some(photos)}
    />
  );
}

function Picks({ data, tall, photos }: Props<"picks">) {
  const { picks } = data;
  const hot = picks.filter((p) => p.chance < 50).length;
  const total = picks.reduce((sum, p) => sum + p.points, 0).toLocaleString("en-GB");
  const [size, small] = tall ? [76, 28] : [54, 22];
  return (
    <Layout
      data={data}
      tall={tall}
      title={<div style={big(tall ? 128 : 82)}>My Takes</div>}
      sheet={<PickSheet picks={picks} photos={photos} tall={tall} result={false} />}
      foot={
        <div style={row({ gap: tall ? 64 : 36 })}>
          <Stat n={total} label={picks.length === 1 ? "points if right" : "points if all right"} size={size} small={small} icon="points" />
          {hot > 0 && <Stat n={String(hot)} label={hot === 1 ? "Hot Take" : "Hot Takes"} size={size} small={small} />}
        </div>
      }
      ask="Think I’m wrong?"
      credit={some(photos)}
    />
  );
}

function Upset({ data, tall, photos }: Props<"upset">) {
  const { faces, winner, loser, chance, score, fansCalled } = data;
  const line = `${winner} beat ${loser}`;
  const fans = fansCalled === null ? "" : fansCalled < 1 ? "Almost no Fan Takes had it." : `${fansCalled}% of Fan Takes had it.`;
  const width = SHEET[tall ? "tall" : "wide"];
  const x = tall ? 40 : 30;
  return (
    <Layout
      data={data}
      tall={tall}
      title={
        <div style={col()}>
          <div style={big(tall ? 100 : 64)}>Upset</div>
          <div style={big(tall ? 100 : 64)}>of the day</div>
        </div>
      }
      sheet={
        <Sheet tall={tall}>
          <div style={row({ gap: 6 })}>
            {faces.map((f) => (
              <Face key={f.id} player={f} photos={photos} w={(width - 6) / 2} h={tall ? 440 : fans ? 350 : 380} radius={0} />
            ))}
          </div>
          <div style={col({ padding: tall ? "36px 40px 38px" : "26px 30px 28px" })}>
            <div style={big(fit(line, tall ? 76 : 56, width - 2 * x))}>{line}</div>
            <div style={text(tall ? 32 : 25, { marginTop: tall ? 18 : 14, color: MUTED, whiteSpace: "pre" })}>{score.join("   ")}</div>
            {fans && <div style={text(tall ? 28 : 22, { marginTop: 6, color: MUTED })}>{fans}</div>}
          </div>
        </Sheet>
      }
      foot={<Stat n={`${chance}%`} label="was CourtTake AI’s chance" size={tall ? 92 : 72} small={tall ? 28 : 22} />}
      ask="Did you see it coming?"
      credit={some(photos)}
    />
  );
}

/** Who wins it, as big as it gets, then the other three of the last four and the call people will argue with. */
function WholeDraw({ data, tall, photos }: Props<"draw">) {
  const { champion, others, bold, hot } = data;
  const width = SHEET[tall ? "tall" : "wide"];
  const x = tall ? 40 : 28;
  const inner = width - 2 * x;
  const face = tall ? 330 : 196;
  const gap = tall ? 24 : 16;
  const third = Math.floor((inner - 2 * gap) / 3);
  const space = inner - face - (tall ? 36 : 26);
  return (
    <Layout
      data={data}
      tall={tall}
      title={<div style={big(tall ? 128 : 82)}>My Draw</div>}
      sheet={
        <Sheet tall={tall}>
          <div style={row({ gap: tall ? 36 : 26, padding: `${tall ? 40 : 28}px ${x}px ${tall ? 32 : 20}px` })}>
            <Face player={champion} photos={photos} w={face} radius={tall ? 28 : 20} />
            <div style={col()}>
              <Labelled icon="points" size={tall ? 30 : 22} style={{ color: MUTED }}>
                My champion
              </Labelled>
              <div style={big(fit(champion.short, tall ? 92 : 64, space), { margin: tall ? "18px 0 20px" : "12px 0 14px" })}>{champion.short}</div>
              <div style={text(tall ? 28 : 21, { color: MUTED })}>{`CourtTake AI gives it ${champion.chance}`}</div>
            </div>
          </div>
          <div style={row({ gap, padding: `${tall ? 30 : 18}px 0`, margin: `0 ${x}px`, borderTop: `2px solid ${LINE}`, alignItems: "flex-start" })}>
            {others.map((o) => {
              const f = tall ? 84 : 56;
              const w = third - f - (tall ? 16 : 11);
              return (
                <div key={o.player.id} style={row({ width: third, gap: tall ? 16 : 11 })}>
                  <Face player={o.player} photos={photos} w={f} />
                  <div style={col()}>
                    <div style={big(fit(o.short, tall ? 34 : 24, w), { lineHeight: 1.2 })}>{o.short}</div>
                    <Labelled icon={o.hot ? "hotTake" : undefined} size={tall ? 23 : 17} style={{ color: MUTED }}>
                      {o.where}
                    </Labelled>
                  </div>
                </div>
              );
            })}
          </div>
          {bold && (
            <div style={col({ padding: `${tall ? 28 : 18}px 0 ${tall ? 36 : 24}px`, margin: `0 ${x}px`, borderTop: `2px solid ${LINE}` })}>
              <Labelled icon="hotTake" size={tall ? 26 : 19} style={{ color: MUTED }}>
                Boldest Hot Take
              </Labelled>
              <div style={big(fit(bold.line, tall ? 48 : 34, inner), { margin: tall ? "14px 0 10px" : "9px 0 6px", lineHeight: 1.1 })}>{bold.line}</div>
              <div style={text(tall ? 26 : 19, { color: MUTED })}>{`CourtTake AI gives it ${bold.chance}`}</div>
            </div>
          )}
        </Sheet>
      }
      foot={<Stat n={String(hot)} label={hot === 1 ? "Hot Take" : "Hot Takes"} size={tall ? 92 : 64} small={tall ? 28 : 22} />}
      ask="Think I’m wrong?"
      credit={some(photos)}
    />
  );
}

export function ShareCard({ data, size, photos }: { data: CardData; size: CardSize; photos: Photos }) {
  const tall = size === "tall";
  return (
    <div style={col({ width: "100%", height: "100%", position: "relative", padding: tall ? `${PAD.tall}px ${PAD.tall}px 56px` : `${PAD.wide}px ${PAD.wide}px 34px`, color: PAGE, fontFamily: "Archivo", fontWeight: 500 })}>
      <Ground surface={data.surface} size={size} />
      {data.kind === "result" ? <Result data={data} tall={tall} photos={photos} /> : data.kind === "draw" ? <WholeDraw data={data} tall={tall} photos={photos} /> : data.kind === "picks" ? <Picks data={data} tall={tall} photos={photos} /> : <Upset data={data} tall={tall} photos={photos} />}
    </div>
  );
}
