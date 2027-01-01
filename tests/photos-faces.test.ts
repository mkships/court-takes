import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import faces from "@/data/faces.json";
import { PHOTOS } from "@/lib/photos";

it("knows where the face is in every photo, also after a swap", () => {
  const known: Record<string, { x: number; top: number; chin: number; photo: string }> = faces;
  const wrong = PHOTOS.filter(({ id }) => {
    const face = known[id];
    const photo = createHash("sha256").update(readFileSync(`public/players/${id}-large.jpg`)).digest("hex").slice(0, 8);
    return face?.photo !== photo || face.top >= face.chin;
  });
  expect(wrong.map((p) => `${p.name} (${p.id})`), "Run python3 scripts/find-faces.py, then look at the photo on /what-if").toEqual([]);
});
