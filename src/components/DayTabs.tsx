import { NavLink } from "./NavLink";
import { SubHeader, SubNav } from "./SubHeader";

/** For the pages that belong to a day's Daily Takes. Today itself says where and what is played instead. */
export function DayTabs() {
  return (
    <SubHeader>
      <SubNav label="The Daily Takes">
        <NavLink href="/">Daily Takes</NavLink>
        <NavLink href="/recap">Recap</NavLink>
      </SubNav>
    </SubHeader>
  );
}
