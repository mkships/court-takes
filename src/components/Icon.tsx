import type { ReactNode } from "react";

/*
 * One set, drawn for this site: a 24 grid, one line weight, round ends. An icon stands beside words and helps a fan find
 * them faster. It never stands alone, and one that adds nothing to the words doesn't belong here.
 */
const racket = (
  <>
    <ellipse cx="12" cy="7.4" rx="4.3" ry="5.2" />
    <path d="M12 12.6V22" />
  </>
);

const DRAWN = {
  // Pages
  today: <><rect x="3.5" y="5" width="17" height="16" rx="3" /><path d="M8 2.8V7M16 2.8V7" /><circle cx="12" cy="14" r="3.6" fill="currentColor" stroke="none" /></>,
  matches: <><g transform="rotate(42 12 12)">{racket}</g><g transform="rotate(-42 12 12)">{racket}</g></>,
  players: <><circle cx="12" cy="8.2" r="5" /><path d="M7.2 6.8c3.2 1 6.4 1 9.6 0M3.8 21c.8-4 4-6 8.2-6s7.4 2 8.2 6" /></>,
  whatIf: <><circle cx="12" cy="12" r="3.4" /><path d="M4 10.5A8.3 8.3 0 0 1 19 7.5M20 13.5A8.3 8.3 0 0 1 5 16.5" /><path d="M19.6 3.5v4.3h-4.3M4.4 20.5v-4.3h4.3" /></>,
  myTakes: <><path d="M12 3c5 0 9 3.3 9 7.7s-4 7.7-9 7.7c-1 0-2-.1-2.9-.4L4.5 20.7l.9-4.3C3.9 15 3 13 3 10.7 3 6.3 7 3 12 3z" /><path d="m8.2 10.8 2.6 2.6 5-5.2" /></>,
  record: <><rect x="2.8" y="4" width="18.4" height="12.5" rx="2.5" /><path d="M12 4v12.5M7.5 16.5 6 21M16.5 16.5 18 21M5.4 10.4l1.5 1.5 2.5-3M15 8.7l3.2 3.2M18.2 8.7 15 11.9" /></>,
  // Courts
  hard: <><rect x="2.5" y="5" width="19" height="14" rx="1" /><path d="M12 3.2v17.6M7 8v8M17 8v8M7 12h10" /></>,
  clay: <><ellipse cx="16.5" cy="8" rx="4.2" ry="3" transform="rotate(-32 16.5 8)" /><path d="M12 12.5 4 19M9.5 10.5l-5 4M15 14.5 9.5 19.5" /></>,
  grass: <><path d="M3 20.5h18M12 20.5C12 13 12 8.5 13.5 3.5M8.5 20.5C8.5 15 7.5 11.5 4.5 8.5M15.5 20.5c0-5 1.2-8 4-10.5" /></>,
  // What a pick means
  hotTake: <><path d="M12.6 2.5c.3 3.7 6 6 6 11.8a6.6 6.6 0 0 1-13.2 0c0-2.5 1.1-4.3 2.6-5.7.2 1.5.8 2.5 1.7 3-.3-3.4.5-6.6 2.9-9.1z" /><circle cx="12" cy="16.2" r="2.3" /></>,
  withModel: <><g transform="rotate(38 12 12)"><ellipse cx="12" cy="7.6" rx="5.8" ry="6.9" /><path d="M12 14.5v2.6" /><rect x="10.7" y="17.1" width="2.6" height="6.4" rx="1.2" /></g><path d="m12.2 7.9 2 2.2 3.8-4.3" /></>,
  coinFlip: <><ellipse cx="12" cy="9" rx="7" ry="4" transform="rotate(-18 12 9)" /><path d="M5.3 11.2v2.6c1 2.3 4.6 2.8 8.4 1.5 3.4-1.2 5.4-3.3 5-5.5V7.2M7 20.5h10" /></>,
  points: <><path d="M7 3.5h10v6a5 5 0 0 1-10 0zM12 14.5v3.5M8 21h8M9.5 21c0-2 1-3 2.5-3s2.5 1 2.5 3" /><path d="M7 5.5H3.8c0 3 1.2 4.8 3.5 5.2M17 5.5h3.2c0 3-1.2 4.8-3.5 5.2" /></>,
  closed: <><rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5" /><path d="M8 10.5V7.3a4 4 0 0 1 8 0v3.2" /></>,
  // Why a fan picked
  form: <path d="m3 17.5 5.5-6 4 3.5L21 6M15.5 5.5H21V11" />,
  serve: <><g transform="rotate(28 12 14)"><ellipse cx="12" cy="10" rx="3.9" ry="4.7" /><path d="M12 14.7V23" /></g><circle cx="7" cy="4.7" r="2.2" /></>,
  return: <><circle cx="18.5" cy="5" r="2.3" /><path d="M18.5 10.5c0 4-2.3 6-6 6H4M8.3 12.2 4 16.5l4.3 4.3" /></>,
  history: <><path d="M4.2 8.5A8.6 8.6 0 1 1 3.4 12.5M4 3.8v4.9h4.9" /><path d="M12 7.5V12l3.2 2" /></>,
  gut: <path d="M12 20.5C6 16.5 3 13 3 9a4.7 4.7 0 0 1 9-2 4.7 4.7 0 0 1 9 2c0 4-3 7.5-9 11.5z" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof DRAWN | "surface";

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
      {DRAWN[name === "surface" ? "hard" : name]}
    </svg>
  );
}
