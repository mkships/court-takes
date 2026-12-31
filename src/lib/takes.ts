"use client";

import { useSyncExternalStore } from "react";
import { isReason, type Reason } from "./takes/reasons";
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
  /** Why, for picks where the fan said so. */
  reasons: Record<string, Reason>;
  /** Practice days whose results the fan has asked to see. */
  revealed: string[];
}

const KEY = "takes";
const EMPTY: Saved = { picks: {}, reasons: {}, revealed: [] };
const listeners = new Set<() => void>();
let current: Saved | undefined;
/** The pick made last on this page, so that only its ball drops. */
let latest: string | undefined;

function parse(text: string | null): Saved {
  try {
    const { picks, reasons, revealed } = JSON.parse(text ?? "{}");
    return {
      picks: Object.fromEntries(Object.entries(picks ?? {}).filter(([, side]) => side === "a" || side === "b")) as Saved["picks"],
      reasons: Object.fromEntries(Object.entries(reasons ?? {}).filter(([, reason]) => isReason(reason))) as Saved["reasons"],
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

const without = <T,>(all: Record<string, T>, ids: string[]) => Object.fromEntries(Object.entries(all).filter(([id]) => !ids.includes(id)));

/** Picks a side, or takes the pick back when that side was already picked. */
export function togglePick(matchId: string, side: Side) {
  const { picks, reasons, revealed } = read();
  const next = { ...picks };
  if (next[matchId] === side) delete next[matchId];
  else next[matchId] = side;
  latest = next[matchId] && matchId;
  // A reason belongs to the side it was given for.
  write({ picks: next, reasons: without(reasons, [matchId]), revealed });
}

/** Says why a pick was made, or takes the reason back. */
export function setReason(matchId: string, reason: Reason | undefined) {
  const { picks, reasons, revealed } = read();
  if (!picks[matchId]) return;
  const rest = without(reasons, [matchId]);
  write({ picks, reasons: reason ? { ...rest, [matchId]: reason } : rest, revealed });
}

export function reveal(dayId: string) {
  const { picks, reasons, revealed } = read();
  write({ picks, reasons, revealed: [...new Set([...revealed, dayId])] });
}

/** Clears a practice day, so the fan can play it again. */
export function startAgain(dayId: string, matchIds: string[]) {
  const { picks, reasons, revealed } = read();
  latest = undefined;
  write({
    picks: without(picks, matchIds),
    reasons: without(reasons, matchIds),
    revealed: revealed.filter((id) => id !== dayId),
  });
}

export const wasJustPicked = (matchId: string) => latest === matchId;

/** Empty on the server and during the first render in the browser. */
export const useTakes = () => useSyncExternalStore(subscribe, read, () => EMPTY);
