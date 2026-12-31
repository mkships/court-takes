/** The pages in the top banner and in the phone's bottom bar. Add a page here only once it exists. The bottom bar has room for five, so it leaves out `wide` ones, which the footer links to. */
export const NAV: { href: string; label: string; wide?: boolean }[] = [
  { href: "/", label: "Today" },
  { href: "/matches", label: "Matches" },
  { href: "/players", label: "Players", wide: true },
  { href: "/what-if", label: "What If" },
  { href: "/my-takes", label: "My Takes" },
  { href: "/track-record", label: "Track Record" },
];
