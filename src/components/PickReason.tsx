"use client";

import { REASON_KEYS, REASONS, isReason } from "@/lib/takes/reasons";
import { setReason, useTakes } from "@/lib/takes";
import type { BoardMatch } from "@/lib/types";
import styles from "./PickReason.module.css";

/**
 * Lets a fan say why they made a pick. Shows nothing until there is one.
 * `locked` is for a match that no longer takes picks, and leaves only the words.
 */
export function PickReason({ match, locked = false }: { match: BoardMatch; locked?: boolean }) {
  const { picks, reasons } = useTakes();
  const pick = picks[match.id];
  const reason = reasons[match.id];
  if (!pick || (locked && !reason)) return null;
  if (locked) return <span className={styles.said}>Your reason: {REASONS[reason!].toLowerCase()}</span>;
  return (
    <label className={styles.ask}>
      <span>Why {match[pick].short}?</span>
      <select value={reason ?? ""} onChange={(event) => setReason(match, isReason(event.target.value) ? event.target.value : undefined)}>
        <option value="">{reason ? "No reason" : "Add a reason"}</option>
        {REASON_KEYS.map((key) => (
          <option key={key} value={key}>
            {REASONS[key]}
          </option>
        ))}
      </select>
    </label>
  );
}
