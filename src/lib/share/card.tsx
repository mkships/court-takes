import { Fragment, isValidElement, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { word } from "@/lib/recap/day";
import { SITE_URL } from "@/lib/site";
import type { Surface } from "@/lib/types";
import { resultHeadline, type CardData, type CardFace, type CardPick } from "./data";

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
const PADDING = { wide: { x: 48, y: 36 }, tall: { x: 60, y: 56 } };
const inner = (tall: boolean) => (tall ? CARD_SIZES.tall.width - 2 * PADDING.tall.x : CARD_SIZES.wide.width - 2 * PADDING.wide.x);

const PAGE = "#FFFFFF";
const SOFTER = "#E8EEF7";
const LINE = "#E4E9F1";
const INK = "#14213A";
const MUTED = "#58647A";
const BLUE = "#2C5CB5";
const RIGHT = "#2F8556";
const FLAME = "#D9532C";
const BALL = "#CED25A";
const COURTS: Record<Surface, string> = { hard: "#3A6CC9", clay: "#A8583B", grass: "#47794D" };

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

function Header({ data, tall }: { data: CardData; tall: boolean }) {
  return (
    <div style={row({ justifyContent: "space-between", width: "100%" })}>
      <div style={big(tall ? 40 : 34)}>CourtTakes</div>
      <Labelled icon={data.surface} size={tall ? 28 : 24} style={{ color: MUTED }}>{`${data.day}, ${data.event}`}</Labelled>
    </div>
  );
}

/** Fine print. A card travels without the footer, so it says where the photographers are credited. */
function Credit({ tall }: { tall: boolean }) {
  return <div style={text(tall ? 17 : 15, { color: MUTED })}>{`*Photo credits: ${new URL(SITE_URL).host}/credits`}</div>;
}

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
        <div style={big(fit(p.pick, h * 0.35, space), { lineHeight: 1.15 })}>{p.pick}</div>
        <Labelled icon={hot ? "hotTake" : undefined} size={fit(over, h * 0.235, hot ? space - h * 0.34 : space)} style={{ color: MUTED }}>
          {over}
        </Labelled>
      </div>
      <div style={big(h * 0.38, { marginLeft: "auto", color: result && !p.right ? MUTED : INK })}>{!result ? String(p.points) : p.right === null ? "Void" : p.right ? `+${p.points}` : "0"}</div>
    </div>
  );
}

function Scores({ you, model, size, gap }: { you: number; model: number; size: number; gap: number }) {
  const score = (label: string, n: number, color: string) => (
    <div style={col()}>
      <div style={text(size * 0.15)}>{label}</div>
      <div style={big(size, { color, marginTop: size * 0.04 })}>{String(n)}</div>
    </div>
  );
  return (
    <div style={row({ gap })}>
      {score("My Takes", you, BLUE)}
      {score("Model’s Take", model, INK)}
    </div>
  );
}

/** Everything between the header and the credit, spread over the height. */
const Body = ({ tall, children }: { tall: boolean; children: ReactNode }) => (
  <div style={col({ width: "100%", flexGrow: 1, justifyContent: "space-between", padding: tall ? "44px 0 28px" : "26px 0 16px" })}>{children}</div>
);

type Props<K extends CardData["kind"]> = { data: Extract<CardData, { kind: K }>; tall: boolean; photos: Photos };

function Result({ data, tall, photos }: Props<"result">) {
  const { picks, right, of, points, modelRight } = data;
  const line = resultHeadline(picks);
  const hot = picks.some((p) => p.right && p.chance < 50);
  const w = inner(tall);
  if (tall)
    return (
      <Body tall={tall}>
        <Scores you={right} model={modelRight} size={200} gap={110} />
        <div style={col()}>
          {picks.map((p, i) => (
            <PickRow key={i} p={p} photos={photos} w={w} h={92} first={i === 0} result />
          ))}
        </div>
        <div style={row({ width: "100%", justifyContent: "space-between", alignItems: "flex-end" })}>
          <div style={row({ gap: 14 })}>
            <CardIcon name="points" size={44} />
            <div style={big(56, { color: BLUE })}>{plural(points, "point")}</div>
          </div>
          <div style={text(32)}>Think you’d beat me?</div>
        </div>
      </Body>
    );
  const [tile, gap] = [136, 20];
  return (
    <Body tall={tall}>
      <div style={row({ width: "100%", justifyContent: "space-between" })}>
        <Scores you={right} model={modelRight} size={190} gap={52} />
        <div style={row({ width: 4 * tile + 3 * gap, flexWrap: "wrap", gap, justifyContent: "flex-end" })}>
          {picks.map((p, i) => (
            <div key={i} style={col({ width: tile, position: "relative" })}>
              <Face player={p.player} photos={photos} w={tile} h={124} radius={16} faded={!p.right} />
              <div style={{ display: "flex", position: "absolute", top: 86, right: -6 }}>
                <Mark right={p.right} size={44} />
              </div>
              <div style={text(fit(p.pick, 21, tile), { marginTop: 6, color: p.right ? INK : MUTED })}>{p.pick}</div>
            </div>
          ))}
        </div>
      </div>
      <div style={col()}>
        <div style={row({ gap: 10 })}>
          {hot && <CardIcon name="hotTake" size={42} />}
          <div style={big(fit(line, 40, hot ? w - 52 : w))}>{line}</div>
        </div>
        <Labelled icon="points" size={25} style={{ marginTop: 10, color: MUTED }}>{`${right} of ${of} right for ${plural(points, "point")}`}</Labelled>
      </div>
    </Body>
  );
}

function Picks({ data, tall, photos }: Props<"picks">) {
  const { picks } = data;
  const n = picks.length;
  const hot = picks.filter((p) => p.chance < 50).length;
  const total = picks.reduce((sum, p) => sum + p.points, 0).toLocaleString("en-GB");
  const foot = `points if ${n === 1 ? "it is" : `all ${word(n)} are`} right`;
  if (tall)
    return (
      <Body tall={tall}>
        <div style={row({ width: "100%", justifyContent: "space-between", alignItems: "flex-end" })}>
          <div style={big(104)}>My Takes</div>
          {hot > 0 && (
            <Labelled icon="hotTake" size={34} style={{ marginBottom: 6 }}>
              {plural(hot, "Hot Take")}
            </Labelled>
          )}
        </div>
        <div style={col()}>
          {picks.map((p, i) => (
            <PickRow key={i} p={p} photos={photos} w={inner(true)} h={101} first={i === 0} result={false} />
          ))}
        </div>
        <div style={row({ width: "100%", justifyContent: "space-between", alignItems: "flex-end" })}>
          <div style={row({ alignItems: "flex-end" })}>
            <div style={{ display: "flex", marginRight: 14, marginBottom: 11 }}>
              <CardIcon name="points" size={64} />
            </div>
            <div style={big(88, { color: BLUE })}>{total}</div>
            <div style={text(28, { marginLeft: 16, marginBottom: 6, color: MUTED })}>{foot}</div>
          </div>
          <div style={text(32, { marginBottom: 6 })}>Think I’m wrong?</div>
        </div>
      </Body>
    );
  const half = Math.ceil(n / 2);
  const w = (inner(false) - 56) / 2;
  return (
    <Body tall={tall}>
      <div style={row({ width: "100%", justifyContent: "space-between", alignItems: "flex-end" })}>
        <div style={row({ alignItems: "flex-end" })}>
          <div style={big(72)}>My Takes</div>
          {hot > 0 && (
            <Labelled icon="hotTake" size={26} style={{ marginLeft: 20, marginBottom: 5 }}>
              {plural(hot, "Hot Take")}
            </Labelled>
          )}
        </div>
        <div style={row({ alignItems: "flex-end" })}>
          <div style={{ display: "flex", marginRight: 12, marginBottom: 9 }}>
            <CardIcon name="points" size={52} />
          </div>
          <div style={big(72, { color: BLUE })}>{total}</div>
          <div style={text(24, { marginLeft: 14, marginBottom: 5, color: MUTED })}>{foot}</div>
        </div>
      </div>
      <div style={row({ width: "100%", justifyContent: "space-between", alignItems: "flex-start" })}>
        {[picks.slice(0, half), picks.slice(half)].map((list, k) => (
          <div key={k} style={col({ width: w })}>
            {list.map((p, i) => (
              <PickRow key={i} p={p} photos={photos} w={w} h={92} first={i === 0} result={false} />
            ))}
          </div>
        ))}
      </div>
    </Body>
  );
}

function Upset({ data, tall, photos }: Props<"upset">) {
  const w = inner(tall);
  const { faces, winner, loser, chance, score, fansCalled } = data;
  const line = `${winner} beat ${loser}`;
  const model = `The model gave ${winner} ${chance}%.`;
  const fans = fansCalled === null ? "" : fansCalled < 1 ? "Almost no Fan Takes had it." : `${fansCalled}% of Fan Takes had it.`;
  const hasPhotos = faces.some((f) => photos[f.id]);
  const pair = hasPhotos && (
    <div style={row({ width: w, gap: 6, borderRadius: 24, overflow: "hidden" })}>
      {faces.map((f) => (
        <Face key={f.id} player={f} photos={photos} w={(w - 6) / 2} h={tall ? 560 : 310} radius={0} />
      ))}
    </div>
  );
  const sets = score.join("   ");
  if (tall)
    return (
      <Body tall={tall}>
        <div style={big(80)}>Upset of the day</div>
        {pair}
        <div style={col()}>
          <div style={big(fit(line, hasPhotos ? 84 : 120, w))}>{line}</div>
          <div style={text(34, { marginTop: 18, color: MUTED, whiteSpace: "pre" })}>{sets}</div>
        </div>
        <div style={col()}>
          <div style={big(fit(model, 48, w))}>{model}</div>
          <div style={text(34, { marginTop: 14, color: MUTED })}>{`${fans} Did you see it coming?`.trim()}</div>
        </div>
      </Body>
    );
  return (
    <Body tall={tall}>
      {pair || (
        <div style={col()}>
          <div style={text(30, { color: MUTED, marginBottom: 14 })}>Upset of the day</div>
          <div style={big(fit(line, 120, w))}>{line}</div>
        </div>
      )}
      <div style={row({ width: "100%", justifyContent: "space-between", alignItems: "flex-end" })}>
        <div style={col()}>
          {hasPhotos && <div style={text(24, { color: MUTED, marginBottom: 6 })}>Upset of the day</div>}
          {hasPhotos && <div style={big(fit(line, 60, w * 0.66))}>{line}</div>}
          <div style={text(26, { marginTop: 12, color: MUTED, whiteSpace: "pre" })}>{[sets, fans].filter(Boolean).join("   ")}</div>
        </div>
        <div style={col({ alignItems: "flex-end" })}>
          <div style={big(hasPhotos ? 92 : 150)}>{`${chance}%`}</div>
          <div style={text(24, { marginTop: 6, color: MUTED })}>was the model’s chance</div>
        </div>
      </div>
    </Body>
  );
}

export function ShareCard({ data, size, photos }: { data: CardData; size: CardSize; photos: Photos }) {
  const tall = size === "tall";
  const { x, y } = PADDING[size];
  return (
    <div style={col({ width: "100%", height: "100%", justifyContent: "space-between", padding: `${y}px ${x}px ${y * 0.7}px`, background: PAGE, color: INK, fontFamily: "Archivo", fontWeight: 500 })}>
      <Header data={data} tall={tall} />
      {data.kind === "result" ? (
        <Result data={data} tall={tall} photos={photos} />
      ) : data.kind === "picks" ? (
        <Picks data={data} tall={tall} photos={photos} />
      ) : (
        <Upset data={data} tall={tall} photos={photos} />
      )}
      {Object.keys(photos).length > 0 && <Credit tall={tall} />}
    </div>
  );
}
