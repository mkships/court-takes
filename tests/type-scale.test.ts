import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

const src = new URL("../src/", import.meta.url);
const sheets = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".css")).map((f) => ({ f, css: readFileSync(new URL(f, src), "utf8") }));

test("type keeps to whole sizes of 12px or more", () => {
  const odd = sheets.flatMap(({ f, css }) => [...css.matchAll(/font-size: ([\d.]+)px/g)].filter(([, n]) => +n < 12 || +n % 1).map(([line]) => `${f}: ${line}`));
  expect(odd).toEqual([]);
});

test("type keeps to four weights, and heavier ones only on a What If ticket", () => {
  const odd = sheets.filter(({ f }) => !f.includes("what-if")).flatMap(({ f, css }) => [...css.matchAll(/font-weight: (\d+)/g)].filter(([, n]) => !["400", "500", "600", "700"].includes(n)).map(([line]) => `${f}: ${line}`));
  expect(odd).toEqual([]);
});
