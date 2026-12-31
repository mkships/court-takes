import { NAV } from "@/lib/nav";
import { Icon } from "./Icon";
import { NavLink } from "./NavLink";
import styles from "./TabBar.module.css";

/** The phone's bottom bar. Hidden on wider screens, where the header holds the links. */
export function TabBar() {
  return (
    <nav aria-label="Main" className={styles.bar}>
      {NAV.filter((item) => !item.wide).map((item) => (
        <NavLink key={item.href} href={item.href} also={item.also} className={styles.tab}>
          <Icon name={item.icon} size={22} />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
