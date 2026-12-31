/*
 * Draws the seven slam trophies into public/trophies. They are our own drawings, made after photos of the real cups, and
 * no photo is in them. Fans see them at about 26px, so each is short and round and keeps only what tells it apart: a
 * line under 2 units wide disappears. Every cup is 64 high. Run `npm run trophies` after a change.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Flat tones. There are no gradients on this site. The feet have pale outlines, so that they show in the Night theme. */
const SILVER = { line: "#5f6b7c", shade: "#a9b5c3", base: "#d9e0e8", light: "#ffffff" };
const GOLD = { line: "#80590f", shade: "#cf9a2c", base: "#efc452", light: "#fff0b0" };
const BLACK = { line: "#59667a", shade: "#252e3a", base: "#36414f", light: "#74829a" };
const GREEN = { line: "#2f5d50", shade: "#24493f", base: "#33665a", light: "#7fa79b" };
type Tone = typeof SILVER;

const OUTLINE = 2.4;
let clips = 0;

/** A shape with an outline, shade down its right side and a strip of light on its left. */
function solid(d: string, tone: Tone, [left, right]: [number, number]) {
  const id = `c${clips++}`;
  const w = right - left;
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${tone.base}"/><g clip-path="url(#${id})"><path d="M${left + w * 0.68} 0H${right + 9}V64H${left + w * 0.68}z" fill="${tone.shade}"/><path d="M${left + w * 0.2} 0h${w * 0.15}V64h${-w * 0.15}z" fill="${tone.light}"/></g><path d="${d}" fill="none" stroke="${tone.line}" stroke-width="${OUTLINE}" stroke-linejoin="round"/>`;
}
/** A bent rod on both sides of the middle, `c`. */
function handles(c: number, d: string, tone: Tone, width = 2.8) {
  const rod = `<path d="${d}" stroke="${tone.line}" stroke-width="${width + 3.6}"/><path d="${d}" stroke="${tone.base}" stroke-width="${width}"/>`;
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${rod}<g transform="matrix(-1 0 0 1 ${c * 2} 0)">${rod}</g></g>`;
}
const line = (d: string, color: string, width = 2.2) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
const oval = (x: number, y: number, rx: number, ry: number, fill: string, stroke = "none", width = 2) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const slab = (x1: number, y1: number, x2: number, y2: number, tone: Tone, r = 2) => solid(`M${x1 + r} ${y1}H${x2 - r}q${r} 0 ${r} ${r}V${y2 - r}q0 ${r} ${-r} ${r}H${x1 + r}q${-r} 0 ${-r} ${-r}V${y1 + r}q0 ${-r} ${r} ${-r}z`, tone, [x1, x2]);

const CUPS: Record<string, { left?: number; width: number; draw: () => string }> = {
  // All gold, with a pineapple on the lid
  "wimbledon-men": {
    width: 46,
    draw: () =>
      [
        handles(23, "M35 20C44 14 46 26 34 33", GOLD),
        slab(12, 55, 34, 62.5, BLACK),
        slab(14, 47.5, 32, 56, GOLD, 1),
        solid("M20 38H26L29 48H17z", GOLD, [17, 29]),
        solid("M10 19H36C36 32 32 40 23 40S10 32 10 19z", GOLD, [10, 36]),
        line("M11.5 25.5H34.5", GOLD.line),
        solid("M12 19C12 14 17 12 23 12S34 14 34 19z", GOLD, [12, 34]),
        solid("M23 4.5C26 4.5 27 7 27 9S25.5 13 23 13S19 11 19 9S20 4.5 23 4.5z", GOLD, [19, 27]),
        line("M23 4V1.5M23 4L19.8 2M23 4L26.2 2", GOLD.line),
      ].join(""),
  },
  // The Venus Rosewater Dish on its stand
  "wimbledon-women": {
    width: 50,
    draw: () =>
      [
        slab(11, 55, 39, 62.5, BLACK),
        slab(14, 45, 36, 56, GOLD, 1),
        oval(25, 25, 23.3, 23.3, GOLD.base, GOLD.line, OUTLINE),
        oval(25, 25, 18.5, 18.5, SILVER.base, GOLD.line),
        `<path d="M38 12A18.4 18.4 0 0 1 12 38z" fill="${SILVER.shade}"/>`,
        Array.from({ length: 8 }, (_, i) => `<g transform="rotate(${i * 45} 25 25)">${oval(25, 10.8, 2.5, 1.9, SILVER.light)}</g>`).join(""),
        oval(25, 25, 10.5, 10.5, GOLD.base, GOLD.line),
        oval(25, 25, 5, 5, SILVER.light, GOLD.line),
      ].join(""),
  },
  // A wide bowl with two swans, on green marble
  "roland-garros-men": {
    width: 66,
    draw: () =>
      [
        slab(17, 48, 49, 62.5, GREEN),
        `<rect x="22" y="52.5" width="22" height="6" rx="1" fill="${SILVER.light}"/>`,
        solid("M29 36H37L42 49H24z", SILVER, [24, 42]),
        handles(33, "M53 21C57 15 54 6 62.5 5", SILVER, 3.4),
        solid("M9.5 15H56.5C56.5 30 46 39 33 39S9.5 30 9.5 15z", SILVER, [9.5, 56.5]),
        `<path d="M10.5 20.5C22 25 44 25 55.5 20.5L54 26C43 30 23 30 12 26z" fill="${SILVER.line}"/>`,
        [16, 24.5, 33, 41.5, 50].map((x) => oval(x, 25.2 - Math.abs(x - 33) * 0.08, 1.7, 1.7, SILVER.light)).join(""),
        oval(33, 15, 23.5, 4.5, "#cdb583", SILVER.line, OUTLINE),
      ].join(""),
  },
  // A covered cup with big ears and a medallion, on a black foot and a white block
  "roland-garros-women": {
    width: 52,
    draw: () =>
      [
        handles(26, "M38 20C50 12 53 27 39 34", SILVER, 3.2),
        slab(9, 54, 43, 62.5, { ...SILVER, base: "#f4f6f9", shade: "#dde3ea" }),
        slab(14, 47, 38, 55, BLACK),
        solid("M20 39H32L35 48H17z", SILVER, [17, 35]),
        solid("M12 18H40C40 33 37 41 26 41S12 33 12 18z", SILVER, [12, 40]),
        line("M13.5 28.5H38.5", SILVER.line, 2),
        oval(26, 28.5, 5, 6.5, SILVER.light, SILVER.line, 2.2),
        solid("M13 18C14 10.5 19 7.5 26 7.5S38 10.5 39 18z", SILVER, [13, 39]),
        oval(26, 4.3, 2.6, 2.6, SILVER.light, SILVER.line),
      ].join(""),
  },
  // A very wide bowl with vine handles, gold inside, on a stepped black base
  "australian-open-men": {
    left: -1,
    width: 60,
    draw: () =>
      [
        handles(29, "M46 12C58 6 58 22 45 25", SILVER, 3.6),
        slab(11, 55, 47, 62.5, BLACK, 1.5),
        slab(15, 41, 43, 56, BLACK, 1),
        `<rect x="20" y="46" width="18" height="8" rx="1" fill="${SILVER.base}"/>`,
        solid("M25 31H33L37 42H21z", SILVER, [21, 37]),
        solid("M8.5 9H49.5C47 14 48 17 46.5 21C43.5 29.5 37 34 29 34S14.5 29.5 11.5 21C10 17 11 14 8.5 9z", SILVER, [8.5, 49.5]),
        line("M13 20C17 26 24 26 29 21C34 26 41 26 45 20", SILVER.line),
        oval(29, 8.5, 20.5, 4.5, GOLD.shade, SILVER.line, OUTLINE),
        line("M15 8.3C20 6.8 26 6.5 31 6.6", GOLD.base, 1.8),
      ].join(""),
  },
  // Small and high on a slim stem, with golden rackets
  "australian-open-women": {
    width: 46,
    draw: () =>
      [
        handles(23, "M32 17C42 11 43 23 33.5 29.5", SILVER, 2.4),
        slab(9, 56, 37, 62.5, BLACK),
        slab(12, 47, 34, 57, SILVER, 1),
        `<g>${oval(20.3, 50.8, 2.2, 1.8, GOLD.base, GOLD.line, 1.2)}${oval(25.7, 50.8, 2.2, 1.8, GOLD.base, GOLD.line, 1.2)}${line("M21.5 52L25 55M24.5 52L21 55", GOLD.line, 1.5)}</g>`,
        solid("M20.5 33H25.5L25 42L30 48H16L21 42z", SILVER, [16, 30]),
        solid("M12.5 17H33.5C31.5 20 34 23 33 26.5C32 31.5 28 34.5 23 34.5S14 31.5 13 26.5C12 23 14.5 20 12.5 17z", SILVER, [12.5, 33.5]),
        solid("M12.5 17C14 12.5 18 11 23 11S32 12.5 33.5 17z", SILVER, [12.5, 33.5]),
        line("M20.5 6.5L25.5 11M25.5 6.5L20.5 11", GOLD.line, 2),
        oval(19, 4.3, 3.2, 2.7, GOLD.base, GOLD.line, 1.8),
        oval(27, 4.3, 3.2, 2.7, GOLD.base, GOLD.line, 1.8),
      ].join(""),
  },
  // A plain covered cup with a tall finial and two swept handles, and no base
  "us-open": {
    left: -4,
    width: 64,
    draw: () =>
      [
        handles(28, "M41 25.5C43 19.5 47 18 50 19.500C52 20.5 53.5 20.5 56 19.500C55 28 53 37 42 40", SILVER),
        solid("M15 62.5C15 57 20 55 28 55S41 57 41 62.5z", SILVER, [15, 41]),
        solid("M24 45H32L30.5 50L33.5 56H22.5L25.5 50z", SILVER, [22.5, 33.5]),
        solid("M15 21H41V32C41 42 36 47 28 47S15 42 15 32z", SILVER, [15, 41]),
        line("M20.5 29.5H35.5M23 35H33", SILVER.line),
        solid("M13 21.5C14 16.5 20 14 28 14S42 16.5 43 21.5z", SILVER, [13, 43]),
        solid("M28 6C30.5 9 32 11 31.5 14.5H24.5C24 11 25.5 9 28 6z", SILVER, [24, 32]),
        oval(28, 4.3, 2.5, 2.5, SILVER.light, SILVER.line),
      ].join(""),
  },
};

const folder = join(import.meta.dirname, "../public/trophies");
mkdirSync(folder, { recursive: true });
for (const [name, { left = 0, width, draw }] of Object.entries(CUPS)) {
  const drawing = draw().replace(/\d+\.\d{3,}/g, (n) => String(Math.round(Number(n) * 100) / 100));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} 0 ${width} 64" width="${width}" height="64">${drawing}</svg>\n`;
  writeFileSync(join(folder, `${name}.svg`), svg);
  console.log(name, width, `${Math.round(svg.length / 102.4) / 10} KB`);
}
