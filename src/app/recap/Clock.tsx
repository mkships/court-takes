"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** A UTC moment as a time in the fan's timezone. The server renders UTC and says so. */
export function Clock({ iso }: { iso: string }) {
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  const text = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: inBrowser ? undefined : "UTC",
    timeZoneName: inBrowser ? undefined : "short",
  }).format(new Date(iso));
  return <time dateTime={iso}>{text}</time>;
}
