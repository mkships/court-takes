import Link from "next/link";
import type { ComponentProps } from "react";
import { Icon } from "./Icon";
import styles from "./Pill.module.css";

/**
 * A link that stands on its own. A link inside a sentence stays underlined text. Most are side doors, which a fan can take or leave, and have no arrow.
 * `onward` adds it, for where the page leads: the rest of a list that was cut short, or the step the page asks for.
 */
export function PillLink({ small, onward, className = "", children, ...link }: ComponentProps<typeof Link> & { small?: boolean; onward?: boolean }) {
  return (
    <Link {...link} className={`${styles.pill} ${small ? styles.small : ""} ${className}`}>
      <span>{children}</span>
      {onward && <Icon name="arrow" size={16} />}
    </Link>
  );
}

/** The way up from a page to the list it belongs to. It stands over the title. */
export function PillBack({ children, ...link }: ComponentProps<typeof Link>) {
  return (
    <Link {...link} className={`${styles.pill} ${styles.small}`}>
      <Icon name="back" size={16} />
      <span>{children}</span>
    </Link>
  );
}

/** A link to another site, which opens in a new tab. */
export function PillOut({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={`${styles.pill} ${styles.small}`}>
      {children}
      <Icon name="out" size={15} />
    </a>
  );
}
