import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { creditByLink, photoOf } from "@/lib/photos";
import { CARD_SIZES, ShareCard, type CardSize } from "./card";
import type { CardData } from "./data";

// next/og can't use a variable font, so these are two fixed cuts of Archivo.
const font = (file: string) => readFile(join(process.cwd(), "src/lib/share/fonts", file));
const [medium, bold] = await Promise.all([font("archivo-500.ttf"), font("archivo-720.ttf")]);

/** The photos a card may show, by player id. Every other player gets initials. */
async function photosFor(data: CardData): Promise<Record<string, string>> {
  const [faces, size] =
    data.kind === "upset" ? [data.faces, "large"] : data.kind === "draw" ? [[data.champion, ...data.others.map((o) => o.player)], "large"] : [data.picks.map((p) => p.player), "small"];
  const found = await Promise.all(
    faces
      .filter((f) => {
        const photo = photoOf(f.id);
        return photo && creditByLink(photo);
      })
      .map(async ({ id }) => [id, `data:image/jpeg;base64,${await readFile(join(process.cwd(), "public/players", `${id}-${size}.jpg`), "base64")}`] as const),
  );
  return Object.fromEntries(found);
}

/** A JPEG, because WhatsApp drops a link's picture when the file is large, and photos make a PNG three times the size. */
export async function cardImage(data: CardData, size: CardSize, headers?: Record<string, string>) {
  const png = new ImageResponse(<ShareCard data={data} size={size} photos={await photosFor(data)} />, {
    ...CARD_SIZES[size],
    fonts: [
      { name: "Archivo", data: medium, weight: 500, style: "normal" },
      { name: "Archivo", data: bold, weight: 700, style: "normal" },
    ],
  });
  const jpeg = await sharp(await png.arrayBuffer()).jpeg({ quality: 88, chromaSubsampling: "4:4:4", mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { "Content-Type": "image/jpeg", ...headers } });
}
