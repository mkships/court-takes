"use client";

import { useSyncExternalStore } from "react";
import { savePick } from "./takes/actions";
import { isReason, type Reason } from "./takes/reasons";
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
  /** Why, for the picks where the fan said so. */
  reasons: Record<string, Reason>;
  /** Practice days whose results the fan has asked to see. */
  revealed: string[];
  /** The last pick that could not be saved, so it was undone. Not kept after the page closes. */
  problem?: { matchId: string; reason: "locked" | "unavailable" };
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
    localStorage.setItem(KEY, JSON.stringify({ picks: next.picks, reasons: next.reasons, revealed: next.revealed }));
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

/** A side, and why. Undefined is no pick. */
type Choice = { side: Side; reason?: Reason } | undefined;

const choiceOf = ({ picks, reasons }: Pick<Saved, "picks" | "reasons">, matchId: string): Choice => picks[matchId] && { side: picks[matchId], reason: reasons[matchId] };

const withChoice = <T extends Pick<Saved, "picks" | "reasons">>(saved: T, matchId: string, choice: Choice): T => {
  const next = { ...saved, picks: { ...saved.picks }, reasons: { ...saved.reasons } };
  delete next.picks[matchId];
  delete next.reasons[matchId];
  if (choice) next.picks[matchId] = choice.side;
  if (choice?.reason) next.reasons[matchId] = choice.reason;
  return next;
};

/** What the server last agreed to for each match touched on this page, and how often it was touched. */
const sent = new Map<string, { agreed: Choice; tries: number }>();

type Pickable = Pick<BoardMatch, "id" | "real">;

/** Picks a side, or takes the pick back when that side was already picked. A reason stays with the side it was given for. */
export function togglePick(match: Pickable, side: Side) {
  const after = read().picks[match.id] === side ? undefined : { side };
  latest = after && match.id;
  choose(match, after);
}

/** Says why a pick was made, or takes the reason back. */
export function setReason(match: Pickable, reason: Reason | undefined) {
  const side = read().picks[match.id];
  if (side) choose(match, { side, reason });
}

function choose(match: Pickable, after: Choice) {
  const before = choiceOf(read(), match.id);
  write(withChoice({ ...read(), problem: undefined }, match.id, after));
  if (match.real) void save(match.id, before, after);
}

async function save(matchId: string, before: Choice, after: Choice) {
  const entry = sent.get(matchId) ?? { agreed: before, tries: 0 };
  sent.set(matchId, entry);
  const attempt = ++entry.tries;
  let result: Awaited<ReturnType<typeof savePick>>;
  try {
    result = await savePick(matchId, after?.side ?? null, after?.reason ?? null);
  } catch {
    result = { ok: false, reason: "unavailable" };
  }
  if (result.ok) entry.agreed = after;
  // A newer tap on the same match decides what shows.
  if (result.ok || attempt !== entry.tries) return;
  latest = undefined;
  write({ ...withChoice(read(), matchId, entry.agreed), problem: { matchId, reason: result.reason } });
}

/**
 * Takes over the picks and reasons the server has for these matches, which may come from another
 * device. A match picked on this page keeps that pick, because the page can be older than it.
 */
export function adoptPicks(matchIds: string[], picks: Record<string, Side>, reasons: Record<string, Reason>) {
  const now = read();
  const stale = matchIds.filter((id) => !sent.has(id) && (now.picks[id] !== picks[id] || now.reasons[id] !== reasons[id]));
  if (stale.length) write(stale.reduce((next, id) => withChoice(next, id, choiceOf({ picks, reasons }, id)), now));
}

export function reveal(dayId: string) {
  const now = read();
  write({ ...now, revealed: [...new Set([...now.revealed, dayId])] });
}

/** Clears a practice day, so the fan can play it again. */
export function startAgain(dayId: string, matchIds: string[]) {
  const now = read();
  latest = undefined;
  write({ ...matchIds.reduce((next, id) => withChoice(next, id, undefined), now), revealed: now.revealed.filter((id) => id !== dayId) });
}

export const wasJustPicked = (matchId: string) => latest === matchId;

/** Empty on the server and during the first render in the browser. */
export const useTakes = () => useSyncExternalStore(subscribe, read, () => EMPTY);
