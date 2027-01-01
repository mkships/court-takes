"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import pill from "@/components/Pill.module.css";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import type { Tour } from "@/lib/types";
import type { EraPlayer } from "@/lib/what-if/matchup";
import styles from "./PlayerPicker.module.css";

type Result = { players: EraPlayer[] } | { error: true };

/** A dialog to find any player of one tour. */
export function PlayerPicker({ tour, onPick, onClose }: { tour: Tour; onPick: (player: EraPlayer) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [result, setResult] = useState<Result>();

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  useEffect(() => {
    const stop = new AbortController();
    const wait = setTimeout(
      async () => {
        try {
          const response = await fetch(`/what-if/players?${new URLSearchParams({ tour, q: text })}`, { signal: stop.signal });
          if (!response.ok) throw new Error(`Search failed: ${response.status}`);
          setResult({ players: await response.json() });
        } catch {
          if (!stop.signal.aborted) setResult({ error: true });
        }
      },
      text ? 150 : 0,
    );
    return () => {
      clearTimeout(wait);
      stop.abort();
    };
  }, [tour, text]);

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-label={`Choose a ${tour} player`}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className={styles.inside}>
        <div className={styles.top}>
          <input type="search" autoFocus aria-label={`Search ${tour} players`} placeholder={`Search ${tour} players`} value={text} onChange={(e) => setText(e.target.value)} />
          <button type="button" className={pill.pill} onClick={() => dialog.current?.close()}>
            <Icon name="close" size={16} />
            Close
          </button>
        </div>
        {result && "error" in result && <p role="alert">The search didn’t work. Check your connection and try again.</p>}
        {result && "players" in result && result.players.length === 0 && <p role="status">No {tour} player found. Try another spelling.</p>}
        {result && "players" in result && (
          <ul>
            {result.players.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => onPick(p)}>
                  <PlayerPhoto player={p} size={40} eager />
                  <strong>{p.name}</strong>
                  <span>{p.eras[0].label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </dialog>
  );
}
