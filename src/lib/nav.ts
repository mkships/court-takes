import type { IconName } from "@/components/Icon";

interface Page {
  href: string;
  label: string;
  icon: IconName;
  /** Other addresses that belong to this tab, so it stays marked there. */
  also?: string[];
}

/** The five main pages, in the header, the footer and the phone's bottom bar, which has no room for a sixth. Anything else goes in the second row of one of these. */
export const NAV: Page[] = [
  { href: "/", label: "Today", icon: "today", also: ["/recap", "/share", "/my-draw"] },
  { href: "/matches", label: "Matches", icon: "matches", also: ["/match", "/title-chances"] },
  { href: "/players", label: "Players", icon: "players", also: ["/player", "/h2h", "/my-players"] },
  { href: "/what-if", label: "What If", icon: "whatIf" },
  { href: "/track-record", label: "Track Record", icon: "record", also: ["/leaderboard"] },
];
