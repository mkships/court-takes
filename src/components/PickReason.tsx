"use client";

import { useEffect, useRef, useState } from "react";
import { REASON_KEYS, REASONS } from "@/lib/takes/reasons";
import { setReason, useTakes } from "@/lib/takes";
import type { BoardMatch } from "@/lib/types";
import { Icon } from "./Icon";
import pill from "./Pill.module.css";
import styles from "./PickReason.module.css";

/**
 * Lets a fan say why they made a pick. Shows nothing until there is one.
 * `locked` is for a match that no longer takes picks, and leaves only the words.
 */
export function PickReason({ match, locked = false }: { match: BoardMatch; locked?: boolean }) {
  const { picks, reasons } = useTakes();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const pick = picks[match.id];
  const reason = reasons[match.id];

  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  if (!pick || (locked && !reason)) return null;
  if (locked)
    return (
      <span className={styles.ask}>
        Your reason: <Icon name={reason!} /> {REASONS[reason!]}
      </span>
    );
  return (
    <div ref={box} className={styles.ask}>
      <span>Why {match[pick].short}?</span>
      <button ref={button} type="button" className={`${pill.pill} ${pill.small}`} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name={reason ?? "add"} size={16} />
        {reason ? REASONS[reason] : "Add a reason"}
      </button>
      {open && (
        <div role="group" aria-label={`Why ${match[pick].short}?`} className={styles.list}>
          {REASON_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={key === reason}
              onClick={() => {
                setReason(match, key === reason ? undefined : key);
                setOpen(false);
                button.current?.focus();
              }}
            >
              <Icon name={key} size={22} />
              {REASONS[key]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
