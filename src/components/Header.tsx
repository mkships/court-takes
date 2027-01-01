import Link from "next/link";
import { Suspense } from "react";
import { NAV } from "@/lib/nav";
import { AccountLink, SignIn } from "./AccountLink";
import { Ball } from "./Ball";
import styles from "./Header.module.css";
import { Icon } from "./Icon";
import { NavLink } from "./NavLink";
import { ThemeSwitch } from "./ThemeSwitch";

/** The first row of the header. Each page adds the second one with `SubHeader`. */
export function Header() {
  return (
    <header className={styles.header}>
      <div className={`wrap ${styles.row}`}>
        <Link href="/" className={styles.name}>
          CourtTakes
          <Ball size={11} />
          <small>Beta</small>
        </Link>
        <nav aria-label="Main" className={styles.nav}>
          {NAV.map(({ href, label, icon, also }) => (
            <NavLink key={href} href={href} also={also} className={styles.link}>
              <Icon name={icon} size={19} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className={styles.tools}>
          <ThemeSwitch />
          <Suspense fallback={<SignIn />}>
            <AccountLink />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
