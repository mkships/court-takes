"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { usePlayerSearch } from "@/lib/players/search";
import type { Tour } from "@/lib/types";
import styles from "./PlayerSearch.module.css";

/** Finds a player and links to their page, or with `against`, to that player's head-to-head with them. */
export function PlayerSearch({ label, tour, against }: { label: string; tour?: Tour; against?: string }) {
  const id = useId();
  const [text, setText] = useState("");
  const { players, status } = usePlayerSearch(text, tour, against);
  const href = (player: string) => (against ? `/h2h/${against}/${player}` : `/player/${player}`);
  return (
    <div className={styles.search}>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="search" autoComplete="off" placeholder="Type a name" value={text} onChange={(event) => setText(event.target.value)} />
      <p role="status" className={styles.status}>
        {status}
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
