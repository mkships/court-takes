import Link from "next/link";
import type { ComponentProps } from "react";
import { Icon } from "./Icon";
import styles from "./Pill.module.css";

/** A link that stands on its own. It opens a page, so it always has the arrow. A link inside a sentence stays underlined text. */
export function PillLink({ small, className = "", children, ...link }: ComponentProps<typeof Link> & { small?: boolean }) {
  return (
    <Link {...link} className={`${styles.pill} ${small ? styles.small : ""} ${className}`}>
      <span>{children}</span>
      <Icon name="arrow" size={16} />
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
