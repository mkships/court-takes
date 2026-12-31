import Link from "next/link";
import { Suspense } from "react";
import { NAV } from "@/lib/nav";
import { AccountLink } from "./AccountLink";
import { getToday } from "@/lib/today";
import styles from "./Banner.module.css";
import { MyTakes } from "./MyTakes";
import { NavLink } from "./NavLink";
import { ThemeSwitch } from "./ThemeSwitch";

export async function Banner() {
  const { eight } = await getToday();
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
          <MyTakes matchIds={eight} />
          <ThemeSwitch />
          <Suspense>
            <AccountLink />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
