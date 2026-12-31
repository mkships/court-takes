import { NavLink } from "./NavLink";
import { SubHeader, SubNav } from "./SubHeader";

/** For the pages that belong to a Daily Eight. Today itself says where and what is played instead. */
export function DayTabs() {
  return (
    <SubHeader>
      <SubNav label="The Daily Eight">
        <NavLink href="/">Daily Eight</NavLink>
        <NavLink href="/recap">Recap</NavLink>
      </SubNav>
    </SubHeader>
  );
}
