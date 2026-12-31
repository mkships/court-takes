import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { CARD_SIZES, ShareCard, type CardSize } from "./card";
import type { CardData } from "./data";

// next/og can't use a variable font's widths, so these are three fixed cuts of Archivo.
const font = (file: string) => readFile(join(process.cwd(), "src/lib/share/fonts", file));
const [condensed, medium, semibold] = await Promise.all([font("archivo-condensed-800.ttf"), font("archivo-500.ttf"), font("archivo-600.ttf")]);

export const cardImage = (data: CardData, size: CardSize, headers?: Record<string, string>) =>
  new ImageResponse(<ShareCard data={data} size={size} />, {
    ...CARD_SIZES[size],
    headers,
    fonts: [
      { name: "ArchivoCondensed", data: condensed, weight: 800, style: "normal" },
      { name: "Archivo", data: medium, weight: 500, style: "normal" },
      { name: "Archivo", data: semibold, weight: 600, style: "normal" },
    ],
  });
