import Link from "next/link";
import { Suspense } from "react";
import { NAV } from "@/lib/nav";
import { AccountLink } from "./AccountLink";
import styles from "./Banner.module.css";
import { NavLink } from "./NavLink";
import { ThemeSwitch } from "./ThemeSwitch";

export function Banner() {
  return (
    <header className={styles.banner}>
      <div className={`wrap ${styles.row}`}>
        <Link href="/" className={styles.name}>
          CourtTakes
          <span className={styles.dot} aria-hidden="true" />
        </Link>
        <nav aria-label="Main" className={styles.nav}>
          {NAV.map((item) => (
            <NavLink key={item.href} href={item.href} className={styles.link}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className={styles.tools}>
          <ThemeSwitch />
          <Suspense>
            <AccountLink />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
