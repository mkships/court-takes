/*
 * Draws the seven slam trophies into public/trophies. They are our own drawings: the shapes were measured by eye from
 * photos of the real cups, and no photo is in them. Every cup is 120 high. Run `npm run trophies` after a change.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Flat tones from the edge of the metal to its brightest strip. There are no gradients on this site. */
const METAL = {
  silver: { line: "#66717f", dark: "#8f9ba9", mid: "#b7c1cc", base: "#d6dde5", light: "#f8fafc" },
  gold: { line: "#7a5715", dark: "#a97c22", mid: "#cb9c35", base: "#e5bd52", light: "#fbe9a3" },
  // Their outlines are pale, so that the feet do not disappear into the Night theme.
  black: { line: "#59667a", dark: "#1a212b", mid: "#252e3a", base: "#343e4c", light: "#6b7889" },
  marble: { line: "#5b7d74", dark: "#16302a", mid: "#1f3d36", base: "#2a4b43", light: "#6f8f86" },
};
type Metal = keyof typeof METAL;

/** How light falls on something round, from the left edge (-1) to the right edge (1). */
const BANDS = [
  [-1, -0.86, "mid"],
  [-0.86, -0.62, "base"],
  [-0.62, -0.3, "light"],
  [-0.3, 0.28, "base"],
  [0.28, 0.55, "mid"],
  [0.55, 0.84, "dark"],
  [0.84, 1, "mid"],
] as const;

const n = (v: number) => String(Math.round(v * 10) / 10);
type Point = [y: number, r: number];

/** A smooth line through the points, as curves. */
function curve(points: [number, number][]) {
  let d = "";
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]];
    d += `C${[p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]].map(n).join(" ")}`;
  }
  return d;
}

/** Anything turned on a wheel: its radius at each height. `tilt` rounds the edges, for a cup seen from a little above. */
function turned(cx: number, profile: Point[], metal: Metal, tilt = 0.05, smooth = true) {
  const at = (f: number) => profile.map(([y, r]): [number, number] => [cx + f * r, y + tilt * r * Math.sqrt(Math.max(0, 1 - f * f))]);
  const line = (points: [number, number][]) => (smooth ? curve(points) : points.slice(1).map((p) => `L${p.map(n).join(" ")}`).join(""));
  const strip = (from: number, to: number) => {
    const [left, right] = [at(from), at(to).reverse()];
    const [top, bottom] = [profile[0], profile[profile.length - 1]];
    // Halfway along the edge, so that a wide strip stays round.
    const middle = ([y, r]: Point, f = (from + to) / 2): string => `${n(cx + f * r)} ${n(y + tilt * r * (2 * Math.sqrt(Math.max(0, 1 - f * f)) - (Math.sqrt(Math.max(0, 1 - from * from)) + Math.sqrt(Math.max(0, 1 - to * to))) / 2))}`;
    return `M${left[0].map(n).join(" ")}${line(left)}Q${middle(bottom)} ${right[0].map(n).join(" ")}${line(right)}Q${middle(top)} ${left[0].map(n).join(" ")}z`;
  };
  const tone = METAL[metal];
  // The whole shape first, a little larger, so that it has an outline and no gaps show between the strips.
  return `<path d="${BANDS.map(([from, to]) => strip(from, to)).join("")}" fill="${tone.line}" stroke="${tone.line}" stroke-width="1.6"/>${BANDS.map(([from, to, t]) => `<path d="${strip(from, to)}" fill="${tone[t]}"/>`).join("")}`;
}

/** A handle: a bent rod, drawn once for each side. */
function handles(cx: number, d: string, width: number, metal: Metal, extra = "") {
  const tone = METAL[metal];
  const rod = `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="${tone.line}" stroke-width="${width + 1.6}"/><path d="${d}" stroke="${tone.base}" stroke-width="${width}"/><path d="${d}" stroke="${tone.light}" stroke-width="${n(width * 0.35)}"/></g>${extra}`;
  return `${rod}<g transform="matrix(-1 0 0 1 ${n(cx * 2)} 0)">${rod}</g>`;
}

const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, stroke = "none", width = 1) => `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const shape = (d: string, fill: string, stroke = "none", width = 1) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
const box = (x1: number, y1: number, x2: number, y2: number, fill: string, stroke = "none") => shape(`M${n(x1)} ${n(y1)}H${n(x2)}V${n(y2)}H${n(x1)}z`, fill, stroke);
/** Small marks along the front of a round band, closer together towards its edges. */
const along = (cx: number, r: number, count: number, mark: (x: number, f: number) => string) =>
  Array.from({ length: count }, (_, i) => Math.sin(((i + 0.5) / count - 0.5) * Math.PI)).map((f) => mark(cx + f * r, f)).join("");
const { silver, gold, black, marble } = METAL;

const CUPS: Record<string, { left?: number; width: number; draw: () => string }> = {
  // Gilt, with a pineapple on the lid and a gilt drum under it
  "wimbledon-men": {
    width: 68,
    draw: () => {
      const c = 34;
      return [
        turned(c, [[111, 17.5], [113.5, 19.5], [117, 19.5], [119, 18.5]], "black"),
        turned(c, [[92, 16], [111, 16]], "gold", 0.05, false),
        turned(c, [[90, 16.6], [92.8, 16.6]], "gold", 0.05, false),
        turned(c, [[109, 16.9], [111.8, 16.9]], "gold", 0.05, false),
        ellipse(c, 101.5, 5, 4.5, gold.mid, gold.line),
        turned(c, [[70, 5], [73, 5], [75, 8], [77.5, 6], [81, 4.3], [84, 8], [86, 13], [89.5, 13]], "gold"),
        handles(c, "M53.5 36C52 30 53 25 57 23.5C62 21.5 65.5 26 63.5 32C61.5 38 56 44 53.5 52", 2.8, "gold", ellipse(59, 27.5, 2.2, 2.2, gold.mid, gold.line)),
        turned(c, [[37, 19.5], [48, 19.3], [57, 16.8], [64, 12.5], [69, 7], [71.5, 5]], "gold"),
        // The leaves around the foot of the cup
        along(c, 14.5, 9, (x, f) => shape(`M${n(x)} ${n(60 + Math.abs(f) * -0.5)}L${n(c + f * 7.5)} 68`, "none", gold.dark, 0.9)),
        turned(c, [[27.5, 20.5], [37, 20.5]], "gold", 0.05, false),
        along(c, 19.5, 9, (x, f) => ellipse(x, 33 + Math.sqrt(1 - f * f), 1.9 * Math.sqrt(1 - f * f) + 0.3, 2, "none", gold.dark, 1)),
        ellipse(c, 48.5, 7.5, 5.5, gold.base, gold.line),
        shape("M30 47h8M30.5 50h7", "none", gold.dark, 0.9),
        turned(c, [[19, 7], [21.5, 12], [24, 16.5], [27, 18]], "gold"),
        turned(c, [[11.5, 5], [13, 8.5], [15.5, 8.5], [17, 6.5], [20, 7]], "gold"),
        turned(c, [[3, 1.8], [6, 2.9], [9, 2.8], [11.5, 2.2]], "gold"),
        shape("M34 4C31.5 3.8 30 2.8 29.8 1.4C31.4 1.3 32.6 1.6 33 2C33 1.2 33.4 .7 34 .5C34.6 .7 35 1.2 35 2C35.4 1.6 36.6 1.3 38.2 1.4C38 2.8 36.5 3.8 34 4z", gold.base, gold.line, 0.8),
        shape("M32 5.5l4 3.5M36 5.5l-4 3.5", "none", gold.line, 0.7),
      ].join("");
    },
  },
  // The Venus Rosewater Dish on its stand
  "wimbledon-women": {
    width: 84,
    draw: () => {
      const [c, m] = [42, 42];
      const round = (count: number, at: number, rx: number, ry: number, fill: string, stroke: string) =>
        Array.from({ length: count }, (_, i) => `<g transform="rotate(${n((i * 360) / count)} ${c} ${m})">${ellipse(c, m - at, rx, ry, fill, stroke, 0.9)}</g>`).join("");
      return [
        turned(c, [[111, 23], [114, 25], [117, 25], [119, 24]], "black"),
        turned(c, [[93, 20.5], [111, 21.5]], "gold", 0.08, false),
        box(35, 98, 49, 108, gold.mid, gold.line),
        turned(c, [[82, 19], [86, 21.5], [93, 21.5]], "black", 0.1),
        ellipse(c, m, 40.5, 40.5, gold.base, gold.line, 1.6),
        `<circle cx="${c}" cy="${m}" r="38.6" fill="none" stroke="${gold.dark}" stroke-width="2.4" stroke-dasharray="1.5 1.53"/>`,
        ellipse(c, m, 36.5, 36.5, silver.mid, gold.line),
        // Light on one side of the dish and shade on the other
        shape(`M${c - 25.8} ${m - 25.8}A36.5 36.5 0 0 1 ${c + 25.8} ${m - 25.8}L${c + 17} ${m - 17}A24 24 0 0 0 ${c - 17} ${m - 17}z`, silver.base),
        shape(`M${c - 25.8} ${m + 25.8}A36.5 36.5 0 0 0 ${c + 25.8} ${m + 25.8}L${c + 17} ${m + 17}A24 24 0 0 1 ${c - 17} ${m + 17}z`, silver.dark),
        round(8, 30.3, 5.6, 4.2, silver.base, gold.dark),
        round(8, 30.7, 2.6, 1.7, silver.light, "none"),
        `<g transform="rotate(22.5 ${c} ${m})">${round(8, 30.3, 1.5, 3.6, silver.base, silver.line)}</g>`,
        ellipse(c, m, 24, 24, gold.base, gold.line, 1.2),
        shape(`M${c - 15.5} ${m - 15.5}A22 22 0 0 1 ${c + 15.5} ${m - 15.5}`, "none", gold.light, 2.4),
        ellipse(c, m, 19, 19, silver.base, gold.line),
        round(4, 13.3, 4.6, 3.5, silver.mid, gold.dark),
        round(4, 13.6, 2.2, 1.5, silver.light, "none"),
        ellipse(c, m, 8, 8, gold.base, gold.line, 1.2),
        ellipse(c, m, 5, 5, silver.light, gold.dark),
      ].join("");
    },
  },
  // A wide bowl with vine leaves and two swans, on green marble
  "roland-garros-men": {
    width: 128,
    draw: () => {
      const c = 64;
      return [
        shape("M34 84H93L95 97H33z", marble.base, marble.line, 1.6),
        box(33, 97, 95, 119, marble.mid, marble.line),
        shape("M36 118l5-9M88 98l4 8M91 119l3-7M37 88l6 3M84 87l6 6", "none", marble.light, 0.8),
        box(40, 101, 88, 116, silver.light, silver.line),
        shape("M46 106h36M50 111h28", "none", silver.dark, 1.9),
        turned(c, [[66, 8], [71, 6.8], [77, 8.5], [81, 14], [84, 19], [89, 19.5]], "silver", 0.13),
        handles(c, "M117.5 12.5c5.5 1.5 4 9-3 13", 2.2, "silver", shape("M106.5 31C108.5 22 108 11 115.5 4.5C120 .5 127 2 126.5 7C123 5.5 120 7.5 118.5 11C116.5 18 116 25 110.5 32z", silver.base, silver.line, 1.3) + shape("M110.5 25C111.5 17 112 11 117 6.5C119.5 4.5 122 4 124 4.5", "none", silver.light, 1.9)),
        turned(c, [[30, 43], [38, 42.5], [47, 38.5], [54, 31], [59, 20], [63, 9]], "silver", 0.13),
        along(c, 30, 13, (x, f) => shape(`M${n(x)} ${n(53.5 + 4.5 * Math.sqrt(1 - f * f))}L${n(c + f * 14)} ${n(62 + 2 * Math.sqrt(1 - f * f))}`, "none", silver.dark, 1.1)),
        turned(c, [[17, 44], [30, 43.6]], "silver", 0.13, false),
        shape(`M${c - 43.7} 18.5V27.5C${c - 40} 36 ${c + 40} 36 ${c + 43.7} 27.5V18.5C${c + 40} 27 ${c - 40} 27 ${c - 43.7} 18.5z`, silver.line),
        along(c, 42, 11, (x, f) => {
          const k = Math.sqrt(1 - f * f);
          const y = 23.7 + 5.7 * k;
          return shape(`M${n(x)} ${n(y - 3.3)}l${n(1.2 * k)} 1.8 ${n(2 * k)}-.4-${n(0.8 * k)} 2 ${n(0.9 * k)} 1.9-${n(2 * k)}-.2-${n(1.3 * k)} 1.6-${n(1.3 * k)}-1.6-${n(2 * k)} .2 ${n(0.9 * k)}-1.9-${n(0.8 * k)}-2 ${n(2 * k)} .4z`, silver.light);
        }),
        ellipse(c, 16.5, 44, 6.3, silver.light, silver.line, 1.3),
        ellipse(c, 17, 40.5, 4.7, "#b3a27f", silver.line),
        shape(`M${c - 38} 18.5C${c - 28} 12.5 ${c + 6} 11.5 ${c + 20} 13.5C${c} 14.5 ${c - 24} 16 ${c - 38} 18.5z`, "#e4d6b4"),
      ].join("");
    },
  },
  // A covered cup with a medallion, on a black foot and a white block
  "roland-garros-women": {
    width: 86,
    draw: () => {
      const c = 43;
      return [
        shape("M13 87H73L74.5 104H10z", silver.light, silver.line, 1.3),
        box(10, 104, 74.5, 119, "#e9edf2", silver.line),
        shape("M20 109.5h44M26 114h33", "none", silver.dark, 1.7),
        turned(c, [[88, 20], [91, 23.5], [97, 23.5], [100, 22]], "black", 0.1),
        turned(c, [[80, 18.6], [89, 18.6]], "black", 0.1, false),
        turned(c, [[65, 12], [68, 10.8], [70.5, 14], [75, 18], [80, 18.5]], "silver", 0.07),
        along(c, 17.5, 13, (x, f) => shape(`M${n(c + f * 14.5)} ${n(73 + Math.sqrt(1 - f * f))}L${n(x)} ${n(78.5 + 1.3 * Math.sqrt(1 - f * f))}`, "none", silver.dark, 1.1)),
        handles(c, "M65.5 32.5C69 27 77 25 81.5 30.5C86 36.5 79.5 42.5 72.5 46.5C67.5 49.5 66 52.5 69 56", 3.4, "silver"),
        turned(c, [[28, 23], [42, 22.5], [52, 21], [60, 17.5], [66, 11.5]], "silver", 0.05),
        along(c, 17, 5, (x, f) => shape(`M${n(x)} ${n(63.5 - Math.abs(f) * 5)}v-4.5m-2 1.5l2 2 2-2m-3.5 2.5h3`, "none", silver.line, 1)),
        turned(c, [[42, 22.9], [45, 22.7]], "silver", 0.05, false),
        ellipse(c, 45, 8.8, 12, silver.dark, silver.line, 1.2),
        ellipse(c, 45, 7, 10, "none", silver.light, 1),
        ellipse(c, 45, 5, 7, silver.light, silver.line),
        turned(c, [[25.5, 24.5], [28.5, 24.3]], "silver", 0.05, false),
        turned(c, [[19.5, 19.5], [22, 21.5], [25.5, 22]], "silver", 0.05),
        turned(c, [[11, 3], [12.5, 9], [15.5, 15], [19.5, 19.5]], "silver", 0.05),
        turned(c, [[5, 1.3], [6.5, 3.7], [8, 1.5], [9.5, 3.2], [11.5, 2]], "silver", 0),
        turned(c, [[2.5, 0.8], [3.7, 2.8], [5, 1]], "silver", 0),
        ellipse(c, 1.7, 1.1, 1.1, silver.base, silver.line, 0.9),
      ].join("");
    },
  },
  // The Norman Brookes Challenge Cup, after the Warwick Vase, on a stepped black base
  "australian-open-men": {
    width: 97,
    draw: () => {
      const c = 48.5;
      return [
        shape("M20 109H77L80 113V119H17V113z", black.mid, black.line),
        shape("M24 98H73L77 109H20z", black.base, black.line),
        box(24.5, 80, 72.5, 99, black.mid, black.line),
        box(20.5, 76, 76.5, 81, black.base, black.line),
        box(28.5, 84, 68.5, 106, silver.base, silver.line),
        shape("M34 89.5h29M37 94h23M34 98.5h29M39 102.5h19", "none", silver.dark, 1.5),
        shape("M27 63H70L73.5 70H23.5z", silver.mid, silver.line),
        box(23.5, 70, 73.5, 76, silver.light, silver.line),
        turned(c, [[64, 11], [66, 17.5], [68, 18]], "silver", 0.12),
        turned(c, [[50, 8.5], [52, 11.5], [55, 11.5], [57.5, 8.5], [61, 8.5], [65.5, 11]], "silver", 0.07),
        handles(c, "M79 11.5C85 7.5 94.5 7.5 94 15.5C93.5 22 88.5 24.5 86.5 28.5C84 33 80.5 36 76 37", 4.8, "silver", shape("M84.5 7.5l1.5 4M89.5 8l-.5 4M91 14.5l4.5-.5M90.5 18.5l4 2M87 23.5l3.5 3M84 28.5l3.5 2.5M80.5 33l2.5 3.5", "none", silver.line, 0.9)),
        turned(c, [[11, 35.5], [15, 32.5], [22, 31.5], [30, 31], [38, 27], [45, 18], [50, 8.5]], "silver", 0.06),
        // Heads and vines in relief
        shape("M22 24C27 33 33 34 38 26M38 26C43 34 54 34 59 26M59 26C64 34 70 33 75 24", "none", silver.line, 1.7),
        shape("M22 23C27 32 33 33 38 25M38 25C43 33 54 33 59 25M59 25C64 33 70 32 75 23", "none", silver.light, 0.9),
        [[30, 34, 3.8], [48.5, 37, 4.4], [67, 34, 3.8]].map(([x, y, r]) => ellipse(x, y, r, r + 0.8, silver.mid, silver.line) + ellipse(x - 0.4, y - 0.8, r * 0.55, r * 0.6, silver.light)).join(""),
        along(c, 31, 12, (x, f) => ellipse(x, 18 + 2 * Math.sqrt(1 - f * f), 1.7, 1.5, silver.light, silver.dark, 0.9)),
        along(c, 17, 7, (x, f) => shape(`M${n(x)} ${n(43 + 3 * Math.sqrt(1 - f * f))}l${n(-f * 3)} 4`, "none", silver.dark, 1.3)),
        ellipse(c, 7.5, 37.5, 6.3, silver.base, silver.line, 1.3),
        `<ellipse cx="${c}" cy="7.5" rx="36" ry="5.2" fill="none" stroke="${silver.line}" stroke-width="2.2" stroke-dasharray="1.2 1.6"/>`,
        ellipse(c, 7, 34, 4.3, gold.dark, silver.line),
        shape(`M${c - 31} 8.5C${c - 22} 3.5 ${c + 8} 2.8 ${c + 20} 4.3C${c} 5 ${c - 20} 6 ${c - 31} 8.5z`, gold.base),
      ].join("");
    },
  },
  // The Daphne Akhurst Memorial Cup: small and high on a slim stem, with golden rackets
  "australian-open-women": {
    width: 68,
    draw: () => {
      const c = 34;
      const rackets = (y: number, k: number) =>
        [-1, 1].map((s) => `<g transform="translate(${c} ${y}) scale(${n(s * k)} ${n(k)})">${shape("M1.5 2L-3.5 8.5", "none", gold.line, 2.6)}${shape("M1.5 2L-3.5 8.5", "none", gold.base, 1.2)}<ellipse cx="3.8" cy="-.8" rx="4" ry="3" transform="rotate(-40 3.8 -.8)" fill="${gold.light}" stroke="${gold.line}" stroke-width="1.3"/></g>`).join("");
      return [
        turned(c, [[111.5, 21], [113, 25.5], [117, 26], [119, 26]], "black"),
        turned(c, [[93, 18.3], [112, 18.3]], "silver", 0.05, false),
        rackets(101.5, 1),
        turned(c, [[87, 19], [89, 20.8], [92, 20.8], [94, 19]], "black"),
        turned(c, [[77, 2.6], [79.5, 4.5], [81, 4.3], [83.5, 10], [87.5, 13.5]], "silver"),
        turned(c, [[47, 6], [49.5, 3.8], [54, 3.9]], "silver"),
        turned(c, [[54, 4.4], [78, 2.5]], "silver", 0.05, false),
        turned(c, [[53.5, 4.8], [55.5, 4.8]], "silver", 0.05, false),
        handles(c, "M51.5 29C54.5 27 52.5 22.5 54.5 20.5C57 18.5 60.5 21.5 66 20M59 20.3C67 22 66.5 30 61.5 36.5C57.5 41.5 57.5 44 55 46.5C53 48 51 46.5 51.5 44.5", 1.9, "silver"),
        turned(c, [[22, 16], [27, 15.8], [33, 17], [38.5, 17.3], [43, 14], [46.5, 8.5], [48.5, 4]], "silver"),
        shape("M25 31h18M27 35h14", "none", silver.line, 1.2),
        turned(c, [[18.5, 17.5], [20.5, 18.8], [22.5, 18.3]], "silver"),
        turned(c, [[11.5, 2.5], [13.5, 8], [16.5, 10], [18.5, 17]], "silver"),
        rackets(4.3, 0.9),
      ].join("");
    },
  },
  // A plain covered cup with a tall finial and two swept handles
  "us-open": {
    left: -3,
    width: 106,
    draw: () => {
      const c = 50;
      return [
        turned(c, [[107, 13], [109.5, 18.5], [112, 19], [114, 20], [118.5, 20]], "silver"),
        turned(c, [[86, 8], [90, 5.7], [94.5, 8.5], [98.5, 8.3], [102, 5.8], [105, 9.5], [108, 14.5]], "silver"),
        handles(c, "M75.5 50.5C70 49.5 71.5 44.5 75.5 45.5M75.5 50.5C82.5 49 77 39.5 84 36.5C88.5 35 93 38.5 98.5 40.5M91 38.5C97 46 96.5 55 91.5 61.5C87 67.5 80.5 66 77.5 70.5C75.5 74.5 78.5 78 81 76", 3, "silver"),
        turned(c, [[40, 23.8], [55, 23.5], [68, 23.2], [76, 20.5], [82, 14.5], [87.5, 7]], "silver"),
        shape("M33.5 53h33M37 58.5h26M41.5 64h17", "none", silver.line, 1.5),
        turned(c, [[36.5, 28], [39.5, 28], [41.5, 25]], "silver", 0.05, false),
        turned(c, [[30.5, 7], [32.5, 14], [35, 21], [37, 22.5]], "silver"),
        turned(c, [[21.5, 5], [23.5, 8.3], [26, 7.8], [28, 6.3], [31, 7]], "silver"),
        turned(c, [[9, 1.9], [11, 4], [13, 7.3], [15, 4], [17.5, 2.5], [21.5, 5]], "silver"),
        turned(c, [[4.5, 1.6], [9.5, 2]], "silver"),
        ellipse(c, 3, 2.5, 2.3, silver.light, silver.line),
      ].join("");
    },
  },
};

const folder = join(import.meta.dirname, "../public/trophies");
mkdirSync(folder, { recursive: true });
for (const [name, { left = 0, width, draw }] of Object.entries(CUPS)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} 0 ${width} 120" width="${width}" height="120">${draw()}</svg>\n`;
  writeFileSync(join(folder, `${name}.svg`), svg);
  console.log(name, width, `${Math.round(svg.length / 102.4) / 10} KB`);
}
