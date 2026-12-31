import Link from "next/link";
import { NAV } from "@/lib/nav";
import styles from "./Footer.module.css";

/** Every page, then one line of fine print. It is the only credit on the site: the names, licences and links are on /credits. */
export function Footer() {
  return (
    <footer className={`wrap ${styles.footer}`}>
      <div className={styles.top}>
        <nav aria-label="All pages">
          {NAV.map(({ href, label }) => (
            <Link key={href} href={href}>
              {label}
            </Link>
          ))}
        </nav>
        <p>Free for every fan, with no betting.*</p>
      </div>
      <small>
        * Thanks to the people who share their match data and player photos. <Link href="/credits">They’re all credited here</Link>.
      </small>
    </footer>
  );
}
