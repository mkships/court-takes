/** 1st, 2nd, 3rd, 11th, 148th. */
export function place(n: number) {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  return `${n.toLocaleString("en")}${teen ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
}

/** The word alone: `plural(1, "point")` is "point". */
export const plural = (n: number, word: string) => (n === 1 ? word : `${word}s`);

/** "Thursday 21 January", from `2027-01-21`. The day is the tournament's, so it has no timezone. */
export const dayName = (day: string, options: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`)).replace(",", "");

/** "Lorenzo" and "Musetti". A name that doesn't end with its short form stays whole. */
export const splitName = ({ name, short }: { name: string; short: string }) =>
  name.endsWith(short) ? [name.slice(0, -short.length).trim(), short] : ["", name];
