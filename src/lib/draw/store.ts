"use client";

import { useSyncExternalStore } from "react";
import { blank, sidesOf, type Calls } from "./bracket";
import type { Slot } from "../titles/chances";

/** The fan's draws, kept in the browser. The key is the event and the tour. */
interface SavedDraw {
  calls: Calls;
  /** How many rounds of a past tournament the fan has played. */
  rounds: number;
}
type Saved = Record<string, SavedDraw>;

const KEY = "draws";
const EMPTY: Saved = {};
const listeners = new Set<() => void>();
let current: Saved | undefined;

function parse(text: string | null): Saved {
  try {
    const all = JSON.parse(text ?? "{}") as Saved;
    return Object.fromEntries(
      Object.entries(all).filter(([, d]) => Array.isArray(d?.calls) && d.calls.every((c) => c === null || Number.isInteger(c)) && Number.isInteger(d.rounds)),
    );
  } catch {
    return EMPTY;
  }
}

function read(): Saved {
  if (!current) {
    try {
      current = parse(localStorage.getItem(KEY));
    } catch {
      current = EMPTY;
    }
  }
  return current;
}

const tell = () => listeners.forEach((listener) => listener());

function onStorage(event: StorageEvent) {
  if (event.key !== KEY && event.key !== null) return;
  current = parse(event.newValue);
  tell();
}

function subscribe(listener: () => void) {
  if (!listeners.size) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", onStorage);
  };
}

export function saveDraw(key: string, draw: SavedDraw) {
  current = { ...read(), [key]: draw };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Storage is blocked: the draw lasts until the page closes.
  }
  tell();
}

/** A saved call that no longer fits its match is dropped, such as after a mistake in the draw was put right. */
export function fitting(slots: Slot[], calls: Calls): Calls {
  const clean = blank(slots);
  if (calls.length !== clean.length) return clean;
  calls.forEach((c, m) => {
    if (clean[m] === null && c !== null && sidesOf(slots.length, clean, m).includes(c)) clean[m] = c;
  });
  return clean;
}

/** Empty on the server and during the first render in the browser. */
export const useDraws = () => useSyncExternalStore(subscribe, read, () => EMPTY);

const never = () => () => {};
/** False until the browser's own draws can be read. */
export const useReady = () => useSyncExternalStore(never, () => true, () => false);
