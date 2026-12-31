"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

const FORMATS = {
  full: { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZoneName: "short" },
  day: { weekday: "short", hour: "2-digit", minute: "2-digit" },
  clock: { hour: "2-digit", minute: "2-digit" },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

/** Shows a UTC time in the fan's own timezone: "Fri 22 Jan, 09:30 IST", "Fri 09:30" or "09:30". The server renders UTC and says so. */
export function LocalTime({ iso, show = "full" }: { iso: string; show?: keyof typeof FORMATS }) {
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  const text = new Intl.DateTimeFormat("en-GB", {
    ...FORMATS[show],
    ...(!inBrowser && { timeZone: "UTC", timeZoneName: "short" }),
  }).format(new Date(iso));
  return <time dateTime={iso}>{text}</time>;
}
