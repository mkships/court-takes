const words = (name: string) =>
  name
    .replace(/ł/gi, "l")
    .replace(/ø/gi, "o")
    .replace(/đ/gi, "d")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "") // "O'Connell" is "Oconnell" in the archive
    .split(/[^a-z]+/)
    .filter(Boolean)
    .sort();

/** The same key for "Iga Świątek", "Swiatek Iga" and "IGA SWIATEK". */
export const nameKey = (name: string) => words(name).join(" ");

/** What a match row shows for a player we only know by full name. */
export const shortName = (name: string) => name.trim().split(/\s+/).slice(1).join(" ") || name.trim();

export interface Known {
  id: string;
  name: string;
  country: string | null;
}

/** Players the API lists under another first name than the archive does. */
const ALSO: Record<string, string> = {
  "Cori Gauff": "Coco Gauff",
  "Greetje Minnen": "Greet Minnen",
  "Jeff Wolf": "J J Wolf",
};

/** "Paula Badosa Gibert" holds every word of "Paula Badosa". One shared word is not enough. */
const within = (a: string[], b: string[]) => a.length > 1 && a.every((w) => b.includes(w));

/** The one known player this can be, null when there is none, or "unclear" when two share the name. */
export function findPlayer(known: Map<string, Known[]>, given: string, country: string | null): Known | "unclear" | null {
  const name = ALSO[given] ?? given;
  const same = known.get(nameKey(name)) ?? [];
  if (same.length === 1) return same[0]!;
  if (same.length === 0) {
    // One source often adds a middle or second family name. Only trust that within one country.
    if (!country) return null;
    const mine = words(name);
    const near = [...known.values()].flat().filter((p) => {
      const theirs = words(p.name);
      return p.country === country && (within(mine, theirs) || within(theirs, mine));
    });
    return near.length === 1 ? near[0]! : null;
  }
  const here = same.filter((p) => p.country !== null && p.country === country);
  return here.length === 1 ? here[0]! : "unclear";
}

/** Whether two sources can mean the same player. Also reads "Teichmann J.". Only safe when both players of a match agree. */
export function sameName(ours: string, theirs: string): boolean {
  const [mine, other] = [words(ALSO[ours] ?? ours), words(ALSO[theirs] ?? theirs)];
  const fits = (w: string) => mine.includes(w) || (w.length === 1 && mine.some((m) => m.startsWith(w)));
  return (other.length > 1 && other.some((w) => w.length > 1) && other.every(fits)) || within(mine, other);
}
