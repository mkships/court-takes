import type { ReactNode } from "react";
import type { Surface } from "@/lib/types";

/*
 * One set, drawn for this site: a 24 grid, one line weight, round ends. An icon stands beside words and helps a fan find
 * them faster. It never stands alone, and one that adds nothing to the words doesn't belong here. Four things have a colour, because it says
 * something: a court, a right pick (in Mark), a Hot Take and points. The rest take the colour of their words.
 */
const DRAWN = {
  // Pages
  today: <><rect x="3.5" y="5" width="17" height="16" rx="3" /><path d="M8 2.8V7M16 2.8V7" /><circle cx="12" cy="14" r="3.6" fill="currentColor" stroke="none" /></>,
  matches: <><ellipse cx="9.5" cy="7.9" rx="5.3" ry="6.1" /><path d="M6.6 13.1 9.5 16.7l2.9-3.6" /><path d="M7.7 2.3v11.2M11.3 2.3v11.2M4.6 5.9h9.8M4.6 9.7h9.8" strokeWidth="1" /><path d="M9.5 16.7v5.1" strokeWidth="2.6" /><circle cx="18.6" cy="18" r="2.7" fill="currentColor" stroke="none" /></>,
  players: <><circle cx="12" cy="8.2" r="5" /><path d="M7.2 6.8c3.2 1 6.4 1 9.6 0M3.8 21c.8-4 4-6 8.2-6s7.4 2 8.2 6" /></>,
  whatIf: <path d="M3 12h4.5c4.5 0 3.5-6 8-6H20M7.5 12c4.5 0 3.5 6 8 6H20M17 3l3.2 3L17 9M17 15l3.2 3-3.2 3" />,
  record: <path d="m3 6.8 2.3 2.3 4-4.6M13 7h8m-18 9.8 2.3 2.3 4-4.6M13 17h8" />,
  // What a pick means. The two bars are the two win chances, and the full one is the pick
  hotTake: <path d="M12.6 2.5c.3 3.7 6.4 6 6.4 11.8a7 7 0 0 1-14 0c0-2.5 1.1-4.3 2.6-5.7.2 1.5 1 2.7 2.1 3.2-.4-3.4.5-6.8 2.9-9.3z" fill="var(--flame)" stroke="var(--flame)" />,
  withModel: <><path d="M3 20.5h18" /><rect x="5" y="12" width="4.5" height="8.5" rx=".8" /><rect x="14.5" y="4.5" width="4.5" height="16" rx=".8" fill="currentColor" /></>,
  coinFlip: <><circle cx="12" cy="12" r="8.6" /><path d="M12 3.4a8.6 8.6 0 0 1 0 17.2z" fill="currentColor" /></>,
  points: <><path d="M7 3.5h10v6a5 5 0 0 1-10 0z" fill="var(--ball)" /><path d="M12 14.5V18M8 21h8M9.5 21c0-2 1-3 2.5-3s2.5 1 2.5 3" /><path d="M7 5.5H3.8c0 3 1.2 4.8 3.5 5.2M17 5.5h3.2c0 3-1.2 4.8-3.5 5.2" /></>,
  closed: <><rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5" /><path d="M8 10.5V7.3a4 4 0 0 1 8 0v3.2" /></>,
  // One match on, one match back
  back: <path d="m14.5 5.5-6.5 6.5 6.5 6.5" />,
  next: <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />,
  // What a pill or a button does
  arrow: <path d="M4.5 12h15M13 5.5l6.5 6.5-6.5 6.5" />,
  down: <path d="M12 4.5v15M5.5 13l6.5 6.5 6.5-6.5" />,
  up: <path d="M12 19.5v-15M5.5 11 12 4.5l6.5 6.5" />,
  out: <path d="M7 17 17.5 6.5M8.5 6.5h9v9" />,
  add: <path d="M12 5v14M5 12h14" />,
  tick: <path d="m4.5 12.5 5 5L19.5 7" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  share: <path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12.5v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />,
  save: <path d="M12 3.5V15M7.5 10.5 12 15l4.5-4.5M4.5 20.5h15" />,
  again: <path d="M19.8 8.5A8.6 8.6 0 1 0 20.6 12.5M20 3.8v4.9h-4.9" />,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7.5 8 6 8-6" /></>,
  leave: <path d="M13.5 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6.5M10.5 12H21M17 8l4 4-4 4" />,
  bin: <path d="M4 6.5h16M9 6.5V4h6v2.5M6.5 6.5 7.5 20h9l1-13.5M10.2 10.5v5.5M13.8 10.5v5.5" />,
  // The theme a tap brings
  moon: <path d="M20.2 14.6A8.6 8.6 0 0 1 9.4 3.8a8.6 8.6 0 1 0 10.8 10.8z" />,
  sun: <><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4" /></>,
  // Why a fan picked
  surface: <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M12 4v16M7 8.5h10v7H7zM7 12h10" strokeWidth="1.3" /></>,
  form: <path d="m3 17.5 5.5-6 4 3.5L21 6M15.5 5.5H21V11" />,
  serve: <><circle cx="16.8" cy="7.2" r="4.2" /><path d="M11 9.5 3.5 17M12 14l-5 5M8.5 6.5l-4 4" /></>,
  return: <><circle cx="18.5" cy="5" r="2.3" /><path d="M18.5 10.5c0 4-2.3 6-6 6H4M8.3 12.2 4 16.5l4.3 4.3" /></>,
  history: <><path d="M4.2 8.5A8.6 8.6 0 1 1 3.4 12.5M4 3.8v4.9h4.9" /><path d="M12 7.5V12l3.2 2" /></>,
  gut: <path d="M12 20.5C6 16.5 3 13 3 9a4.7 4.7 0 0 1 9-2 4.7 4.7 0 0 1 9 2c0 4-3 7.5-9 11.5z" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof DRAWN | Surface;

const isSurface = (name: IconName): name is Surface => name === "hard" || name === "clay" || name === "grass";

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  // The three courts are one drawing: the outline of any other icon, filled with the colour of the surface.
  const court = isSurface(name);
  return (
    <svg aria-hidden="true" data-surface={court ? name : undefined} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
      {court ? (
        <>
          <rect x="2" y="4" width="20" height="16" rx="2" fill="var(--court)" />
          <path d="M12 5v14M7 8.5h10v7H7zM7 12h10" stroke="#fff" strokeWidth="1.3" strokeLinecap="butt" />
        </>
      ) : (
        DRAWN[name]
      )}
    </svg>
  );
}
