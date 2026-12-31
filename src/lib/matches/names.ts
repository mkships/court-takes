/** The same key for "Iga Świątek", "Swiatek Iga" and "IGA SWIATEK". */
export const nameKey = (name: string) =>
  name
    .replace(/ł/gi, "l")
    .replace(/ø/gi, "o")
    .replace(/đ/gi, "d")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean)
    .sort()
    .join(" ");

/** What a match row shows for a player we only know by full name. */
export const shortName = (name: string) => name.trim().split(/\s+/).slice(1).join(" ") || name.trim();

export interface Known {
  id: string;
  name: string;
  country: string | null;
}

/** The one known player this can be, or null when there is none or more than one. */
export function findPlayer(known: Map<string, Known[]>, name: string, country: string | null): Known | "unclear" | null {
  const same = known.get(nameKey(name)) ?? [];
  if (same.length <= 1) return same[0] ?? null;
  const here = same.filter((p) => p.country !== null && p.country === country);
  return here.length === 1 ? here[0]! : "unclear";
}
