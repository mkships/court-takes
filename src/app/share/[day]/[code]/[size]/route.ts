import { cardImage } from "@/lib/share/image";
import { loadCard } from "@/lib/share/load";

const SIZES = { "wide.jpg": "wide", "tall.jpg": "tall" } as const;

/** The picture behind a share link: wide for link previews, tall for posts and stories. */
export async function GET(_request: Request, { params }: RouteContext<"/share/[day]/[code]/[size]">) {
  const { day, code, size } = await params;
  const shape = Object.hasOwn(SIZES, size) ? SIZES[size as keyof typeof SIZES] : null;
  const found = shape && (await loadCard(day, code));
  if (!found) return new Response("Not found", { status: 404 });
  // A finished day only changes if a score is corrected.
  const seconds = found.final ? 86400 : 300;
  return await cardImage(found.card, shape, { "Cache-Control": `public, max-age=300, s-maxage=${seconds}` });
}
