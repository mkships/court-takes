"use client";

import { useSyncExternalStore } from "react";
import { savePick } from "./takes/actions";
import type { BoardMatch, Side } from "./types";

/**
 * The fan's picks. Every pick button on the site goes through here, so a pick made on
 * one page shows on all of them.
 *
 * Every pick is kept in the browser. A real match's pick is also saved on the server, which
 * refuses it once the match could have started. A practice pick never leaves the browser.
 */
interface Saved {
  picks: Record<string, Side>;
  /** Practice days whose results the fan has asked to see. */
  revealed: string[];
  /** The last pick that could not be saved, so it was undone. Not kept after the page closes. */
  problem?: { matchId: string; reason: "locked" | "unavailable" };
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
    localStorage.setItem(KEY, JSON.stringify({ picks: next.picks, revealed: next.revealed }));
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

const withPick = (picks: Saved["picks"], matchId: string, side: Side | undefined) => {
  const next = { ...picks };
  if (side) next[matchId] = side;
  else delete next[matchId];
  return next;
};

/** What the server last agreed to for each match touched on this page, and how often it was touched. */
const sent = new Map<string, { agreed: Side | undefined; tries: number }>();

/** Picks a side, or takes the pick back when that side was already picked. */
export function togglePick(match: Pick<BoardMatch, "id" | "real">, side: Side) {
  const { picks, revealed } = read();
  const before = picks[match.id];
  const after = before === side ? undefined : side;
  latest = after && match.id;
  write({ picks: withPick(picks, match.id, after), revealed });
  if (match.real) void save(match.id, before, after);
}

async function save(matchId: string, before: Side | undefined, after: Side | undefined) {
  const entry = sent.get(matchId) ?? { agreed: before, tries: 0 };
  sent.set(matchId, entry);
  const attempt = ++entry.tries;
  let result: Awaited<ReturnType<typeof savePick>>;
  try {
    result = await savePick(matchId, after ?? null);
  } catch {
    result = { ok: false, reason: "unavailable" };
  }
  if (result.ok) entry.agreed = after;
  // A newer tap on the same match decides what shows.
  if (result.ok || attempt !== entry.tries) return;
  const { picks, revealed } = read();
  latest = undefined;
  write({ picks: withPick(picks, matchId, entry.agreed), revealed, problem: { matchId, reason: result.reason } });
}

/**
 * Takes over the picks the server has for these matches, which may come from another device.
 * A match picked on this page keeps that pick, because the page can be older than it.
 */
export function adoptPicks(matchIds: string[], saved: Record<string, Side>) {
  const { picks, revealed, problem } = read();
  const stale = matchIds.filter((id) => !sent.has(id) && picks[id] !== saved[id]);
  if (stale.length) write({ picks: stale.reduce((next, id) => withPick(next, id, saved[id]), picks), revealed, problem });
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
