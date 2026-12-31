import { NavLink } from "./NavLink";
import styles from "./TakesTabs.module.css";

const TABS = [
  { href: "/my-takes", label: "My Takes" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/my-players", label: "My players" },
];

export function TakesTabs() {
  return (
    <nav aria-label="My Takes" className={styles.tabs}>
      {TABS.map((tab) => (
        <NavLink key={tab.href} href={tab.href} className={styles.tab}>
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
