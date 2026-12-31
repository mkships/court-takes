import type { IconName } from "@/components/Icon";

interface Page {
  href: string;
  label: string;
  icon: IconName;
  /** Other addresses that belong to this tab, so it stays marked there. */
  also?: string[];
  wide?: boolean;
}

/** The pages in the header and in the phone's bottom bar. Add a page here only once it exists. The bottom bar has room for five, so it leaves out `wide` ones, which the footer links to. */
export const NAV: Page[] = [
  { href: "/", label: "Today", icon: "today", also: ["/recap", "/share"] },
  { href: "/matches", label: "Matches", icon: "matches", also: ["/match", "/title-chances"] },
  { href: "/players", label: "Players", icon: "players", also: ["/player", "/h2h"], wide: true },
  { href: "/what-if", label: "What If", icon: "whatIf" },
  { href: "/my-takes", label: "My Takes", icon: "myTakes", also: ["/leaderboard", "/my-players"] },
  { href: "/track-record", label: "Track Record", icon: "record" },
];
