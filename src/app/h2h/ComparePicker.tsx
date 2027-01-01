"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Icon } from "@/components/Icon";
import button from "@/components/Button.module.css";
import search from "@/components/PlayerSearch.module.css";
import { usePlayerSearch, type Found } from "@/lib/players/search";
import styles from "./h2h.module.css";

type Chosen = Pick<Found, "id" | "tour" | "name">;

/** Two search boxes and a button. The first player sets the tour for the second. */
export function ComparePicker({ first = null }: { first?: Chosen | null }) {
  const router = useRouter();
  const [a, setA] = useState<Chosen | null>(first);
  const [b, setB] = useState<Chosen | null>(null);
  return (
    <form
      className={styles.picker}
      onSubmit={(event) => {
        event.preventDefault();
        if (a && b) router.push(`/h2h/${a.id}/${b.id}`);
      }}
    >
      <Field label="First player" chosen={a} other={b} onChoose={setA} />
      <Field label="Second player" chosen={b} other={a} onChoose={setB} />
      <button type="submit" className={button.main} disabled={!a || !b}>Compare <Icon name="arrow" size={18} /></button>
    </form>
  );
}

function Field({ label, chosen, other, onChoose }: { label: string; chosen: Chosen | null; other: Chosen | null; onChoose: (p: Chosen | null) => void }) {
  const id = useId();
  const [text, setText] = useState("");
  const { players, status } = usePlayerSearch(chosen ? "" : text, other?.tour, other?.id);
  const choose = (p: Chosen) => {
    onChoose(p);
    setText("");
  };
  return (
    <div className={search.search}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="search"
        autoComplete="off"
        placeholder={other ? `Any ${other.tour} player` : "Type a name"}
        value={chosen?.name ?? text}
        onChange={(event) => {
          // Typing over a chosen player starts again.
          onChoose(null);
          setText(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || chosen || !players[0]) return;
          event.preventDefault();
          choose(players[0]);
        }}
      />
      <p role="status" className={search.status}>{status}</p>
      {players.length > 0 && (
        <ul>
          {players.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => choose(p)}>
                <span>{p.name}</span>
                <small>{[p.tour, p.country].filter(Boolean).join(", ")}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
