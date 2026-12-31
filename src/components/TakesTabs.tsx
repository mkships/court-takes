import { NavLink } from "./NavLink";
import { SubHeader, SubNav } from "./SubHeader";

const TABS = [
  { href: "/my-takes", label: "My Takes" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/my-players", label: "My players" },
];

export function TakesTabs() {
  return (
    <SubHeader>
      <SubNav label="My Takes">
        {TABS.map((tab) => (
          <NavLink key={tab.href} href={tab.href}>
            {tab.label}
          </NavLink>
        ))}
      </SubNav>
    </SubHeader>
  );
}
