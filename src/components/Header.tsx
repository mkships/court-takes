import Link from "next/link";
import { Suspense } from "react";
import { NAV } from "@/lib/nav";
import { getToday } from "@/lib/today";
import { AccountLink } from "./AccountLink";
import styles from "./Header.module.css";
import { NavLink } from "./NavLink";
import { TakesCount } from "./TakesCount";
import { ThemeSwitch } from "./ThemeSwitch";

export async function Header() {
  const { eight } = await getToday();
  return (
    <header className={styles.header}>
      <div className={`wrap ${styles.row}`}>
        <Link href="/" className={styles.name}>
          CourtTakes
        </Link>
        <nav aria-label="Main" className={styles.nav}>
          {NAV.map((item) => (
            <NavLink key={item.href} href={item.href} className={styles.link}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className={styles.tools}>
          <TakesCount matchIds={eight} />
          <ThemeSwitch />
          <Suspense>
            <AccountLink />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
