import Link from "next/link";
import type { Tour } from "@/lib/types";
import { NavLink } from "./NavLink";
import { SubHeader, SubNav } from "./SubHeader";

/** The second row of the header on every page about players. A page that shows one tour at a time passes `tours`. */
export function PlayersTabs({ tours }: { tours?: { now: Tour; href: (tour: Tour) => string } }) {
  return (
    <SubHeader>
      <SubNav label="Players">
        <NavLink href="/players" also={["/player"]}>
          Rankings
        </NavLink>
        <NavLink href="/h2h">Head-to-head</NavLink>
        <NavLink href="/my-players">My players</NavLink>
      </SubNav>
      {tours && (
        <SubNav label="Tour">
          {(["ATP", "WTA"] as const).map((t) => (
            <Link key={t} href={tours.href(t)} aria-current={t === tours.now ? "page" : undefined}>
              {t}
            </Link>
          ))}
        </SubNav>
      )}
    </SubHeader>
  );
}
