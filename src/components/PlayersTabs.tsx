import { NavLink } from "./NavLink";
import { SubHeader, SubNav } from "./SubHeader";

export function PlayersTabs() {
  return (
    <SubHeader>
      <SubNav label="Players">
        <NavLink href="/players" also={["/player"]}>
          All players
        </NavLink>
        <NavLink href="/h2h">Head-to-head</NavLink>
        <NavLink href="/my-players">My players</NavLink>
      </SubNav>
    </SubHeader>
  );
}
