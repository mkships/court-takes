import { NAV } from "@/lib/nav";
import { NavLink } from "./NavLink";
import styles from "./TabBar.module.css";

/** The phone's bottom bar. Hidden on wider screens, where the banner holds the links. */
export function TabBar() {
  return (
    <nav aria-label="Main" className={styles.bar}>
      {NAV.filter((item) => !item.wide).map((item) => (
        <NavLink key={item.href} href={item.href} className={styles.tab}>
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
