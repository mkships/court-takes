import type { ReactNode } from "react";
import styles from "./SubHeader.module.css";

/**
 * The second row of the header, which says where the fan is and holds the page's main choices. Every page starts with
 * one, before its `wrap`. Put in plain spans, a `SubNav` for sister pages, or a `Choice` for something that changes this page.
 */
export function SubHeader({ children }: { children: ReactNode }) {
  return (
    <div className={styles.bar}>
      <div className={`wrap ${styles.row}`}>{children}</div>
    </div>
  );
}

/** Links to pages or views that belong together. Use NavLink, or Link with aria-current. */
export function SubNav({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav aria-label={label} className={styles.group}>
      {children}
    </nav>
  );
}

/** Words in a row where exactly one is on. */
export function Choice<T extends string | number>({ label, options, value, onChange }: { label: string; options: readonly { value: T; label: string; icon?: ReactNode }[]; value: T; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className={styles.group}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}
