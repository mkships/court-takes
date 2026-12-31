"use client";

import { useEffect, useState } from "react";
import type { Tour } from "@/lib/types";

export interface Found {
  id: string;
  tour: Tour;
  name: string;
  country: string | null;
}

/** Players whose name holds the text, as the fan types. `status` is there when there is something to say instead. */
export function usePlayerSearch(text: string, tour?: Tour, without?: string): { players: Found[]; status: string } {
  const [found, setFound] = useState<{ term: string; players: Found[] }>();
  const [failed, setFailed] = useState(false);
  const term = text.trim();

  useEffect(() => {
    if (term.length < 2) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const answer = await fetch(`/players/search?${new URLSearchParams({ q: term, ...(tour && { tour }) })}`, { signal: stop.signal });
        if (!answer.ok) throw new Error();
        setFound({ term, players: await answer.json() });
        setFailed(false);
      } catch {
        if (!stop.signal.aborted) setFailed(true);
      }
    }, 200);
    return () => {
      stop.abort();
      clearTimeout(timer);
    };
  }, [term, tour]);

  const players = term.length >= 2 ? (found?.players ?? []).filter((p) => p.id !== without && (!tour || p.tour === tour)) : [];
  const status = failed ? "The search didn’t work. Try again." : term.length >= 2 && found?.term === term && !players.length ? `No player matches “${term}”.` : "";
  return { players, status };
}
