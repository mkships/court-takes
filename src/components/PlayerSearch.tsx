"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import type { Tour } from "@/lib/types";
import styles from "./PlayerSearch.module.css";

interface Found {
  id: string;
  tour: Tour;
  name: string;
  country: string | null;
}

/**
 * Finds a player and links to their page, or with `against`, to that player's head-to-head
 * with them. With `first`, the choice becomes the first half of a head-to-head.
 */
export function PlayerSearch({ label, tour, against, first }: { label: string; tour?: Tour; against?: string; first?: boolean }) {
  const id = useId();
  const [text, setText] = useState("");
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

  const href = (player: string) => (against ? `/h2h/${against}/${player}` : first ? `/h2h?first=${player}` : `/player/${player}`);
  const players = term.length >= 2 ? (found?.players ?? []).filter((p) => p.id !== against) : [];
  return (
    <div className={styles.search}>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="search" autoComplete="off" placeholder="Type a name" value={text} onChange={(event) => setText(event.target.value)} />
      <p role="status" className={styles.status}>
        {failed ? "The search didn’t work. Try again." : term.length >= 2 && found?.term === term && !players.length ? `No player matches “${term}”.` : ""}
      </p>
      {players.length > 0 && (
        <ul>
          {players.map((p) => (
            <li key={p.id}>
              <Link href={href(p.id)} prefetch={false}>
                <span>{p.name}</span>
                <small>{[p.tour, p.country].filter(Boolean).join(", ")}</small>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
