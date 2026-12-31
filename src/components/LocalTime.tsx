"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** Shows a UTC time in the fan's own timezone. The server renders UTC and says so. */
export function LocalTime({ iso }: { iso: string }) {
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  const text = new Intl.DateTimeFormat("en-GB", {
    weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZoneName: "short",
    timeZone: inBrowser ? undefined : "UTC",
  }).format(new Date(iso));
  return <time dateTime={iso}>{text}</time>;
}
