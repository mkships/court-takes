"use client";

import styles from "./record.module.css";

/** Words in a row where exactly one is on, inside a page. For the choice at the top of a page, use `Choice` in the header. */
export function Switch<T extends string>({ label, options, value, onChange }: { label: string; options: readonly { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className={styles.switch}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
