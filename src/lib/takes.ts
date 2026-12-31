"use client";

import { useSyncExternalStore } from "react";
import type { Side } from "./types";

/**
 * The fan's picks. Every pick button on the site goes through here, so a pick made on
 * one page shows on all of them.
 *
 * Picks are kept in the browser for now. A live day's picks also have to reach the
 * server before the match starts; a practice day's never should.
 */
interface Saved {
  picks: Record<string, Side>;
  /** Practice days whose results the fan has asked to see. */
  revealed: string[];
}

const KEY = "takes";
const EMPTY: Saved = { picks: {}, revealed: [] };
const listeners = new Set<() => void>();
let current: Saved | undefined;
/** The pick made last on this page, so that only its ball drops. */
let latest: string | undefined;

function parse(text: string | null): Saved {
  try {
    const { picks, revealed } = JSON.parse(text ?? "{}");
    return {
      picks: Object.fromEntries(Object.entries(picks ?? {}).filter(([, side]) => side === "a" || side === "b")) as Saved["picks"],
      revealed: Array.isArray(revealed) ? revealed : [],
    };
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

function write(next: Saved) {
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage is blocked: the picks last until the page closes.
  }
  listeners.forEach((listener) => listener());
}

function onStorage(event: StorageEvent) {
  if (event.key !== KEY && event.key !== null) return;
  current = parse(event.newValue);
  latest = undefined;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  if (!listeners.size) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", onStorage);
  };
}

/** Picks a side, or takes the pick back when that side was already picked. */
export function togglePick(matchId: string, side: Side) {
  const { picks, revealed } = read();
  const next = { ...picks };
  if (next[matchId] === side) delete next[matchId];
  else next[matchId] = side;
  latest = next[matchId] && matchId;
  write({ picks: next, revealed });
}

export function reveal(dayId: string) {
  const { picks, revealed } = read();
  write({ picks, revealed: [...new Set([...revealed, dayId])] });
}

/** Clears a practice day, so the fan can play it again. */
export function startAgain(dayId: string, matchIds: string[]) {
  const { picks, revealed } = read();
  latest = undefined;
  write({
    picks: Object.fromEntries(Object.entries(picks).filter(([id]) => !matchIds.includes(id))),
    revealed: revealed.filter((id) => id !== dayId),
  });
}

export const wasJustPicked = (matchId: string) => latest === matchId;

/** Empty on the server and during the first render in the browser. */
export const useTakes = () => useSyncExternalStore(subscribe, read, () => EMPTY);
