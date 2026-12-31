import type { Tour } from "@/lib/types";
import type { Slam } from "@/lib/what-if/why";

/*
 * The eight singles trophies, drawn for this site from how they are described, not traced from a picture. Each keeps
 * what tells it apart: the pineapple, the round dish, the swans, the wide urn. Its name always stands beside it.
 */
const base = (y: number, width: number) => <path d={`M${18 - width / 2} ${y}h${width}v${40 - y}h${-width}z`} fill="currentColor" />;
const GOLD = "var(--gold)";
const SILVER = "var(--silver)";

const DRAWN: Record<Slam, Record<Tour, React.ReactNode>> = {
  "Australian Open": {
    // A wide urn after the Warwick Vase, with twisted handles
    ATP: <><path d="M8 11.5C1 10 1 21 9 21.5M28 11.5C35 10 35 21 27 21.5M3.6 13.5l2 1.2M3.3 17.5l2.2-.6M32.4 13.5l-2 1.2M32.7 17.5l-2.2-.6" /><path d="M5.5 7.5h25c0 3-1.7 3.8-2.5 5.5 0 9-4 13-10 13S8 22 8 13C7.2 11.3 5.5 10.5 5.5 7.5z" fill={SILVER} /><path d="M8 13h20M9.5 17c3.5 4.5 13.5 4.5 17 0" /><path d="M15 26h6l1.5 6h-9z" fill={SILVER} />{base(32, 17)}</>,
    // Tall and slender, with a lid
    WTA: <><path d="M12 13c-6-2-7 7-.5 11M24 13c6-2 7 7 .5 11" /><circle cx="18" cy="3.6" r="1.6" fill={GOLD} /><path d="M12 10c0-3 2.5-4.8 6-4.8s6 1.8 6 4.8z" fill={SILVER} /><path d="M11.5 10h13c0 9-1.5 17-6.5 17s-6.5-8-6.5-17z" fill={SILVER} /><path d="M12 14.5h12" stroke={GOLD} /><path d="M16.5 27h3l2.5 6h-8z" fill={SILVER} />{base(33, 13)}</>,
  },
  "Roland Garros": {
    // A wide, shallow bowl with two swans for handles
    ATP: <><path d="M7 21C1.5 19.5 1 10.5 5 9.5c2.2-.6 3.2 1.5 1.6 2.6M29 21c5.5-1.5 6-10.5 2-11.5-2.2-.6-3.2 1.5-1.6 2.6" /><path d="M6 13h24c0 8-4.5 12.5-12 12.5S6 21 6 13z" fill={SILVER} /><path d="M6.6 17.5h22.8" /><path d="M15.5 25.5h5l2 4.5h-9z" fill={SILVER} />{base(30, 20)}</>,
    // A ribbed goblet on a round foot
    WTA: <><path d="M9 11c-6-1.5-6 8.5 1.5 10M27 11c6-1.5 6 8.5-1.5 10" /><path d="M8 7.5h20c0 11-3 17.5-10 17.5S8 18.5 8 7.5z" fill={SILVER} /><path d="M13.5 12c.3 5 1.5 8.5 4.5 13 3-4.5 4.2-8 4.5-13M8.4 12h19.2M18 12v13" /><path d="M16 25h4l2.5 6h-9z" fill={SILVER} /><path d="M10 31h16l2 9H8z" fill="currentColor" /></>,
  },
  Wimbledon: {
    // A gilt cup, and the pineapple on its lid
    ATP: <><path d="M10 15C3 12.5 3 22.5 11.2 24M26 15c7-2.5 7 7.5-1.2 9" /><path d="M18 2.6V.6M18 2.6L16 1M18 2.6L20 1" /><ellipse cx="18" cy="5.6" rx="2.3" ry="2.9" fill={GOLD} /><path d="M10 13c0-2.8 3.4-4.5 8-4.5s8 1.7 8 4.5z" fill={GOLD} /><path d="M9.5 13h17c0 8.5-2.5 14.5-8.5 14.5S9.5 21.5 9.5 13z" fill={GOLD} /><path d="M10.2 18h15.6" /><path d="M16 27h4l2.5 5h-9z" fill={GOLD} />{base(32, 15)}</>,
    // The Venus Rosewater Dish: a round dish, partly gilded
    WTA: <><circle cx="18" cy="20" r="16.5" fill={SILVER} /><path d="M30.4 25.1h.01M23.1 32.4h.01M12.9 32.4h.01M5.6 25.1h.01M5.6 14.9h.01M12.9 7.6h.01M23.1 7.6h.01M30.4 14.9h.01" strokeWidth="2.6" /><circle cx="18" cy="20" r="10" fill={GOLD} /><circle cx="18" cy="20" r="6.5" fill={SILVER} /><circle cx="18" cy="20" r="2.2" fill={GOLD} /></>,
  },
  "US Open": {
    // A plain loving cup with a lid and two sweeping handles
    ATP: <><path d="M11 12C2.5 8 2.5 22 12.5 25M25 12c8.5-4 8.5 10-1.5 13" /><circle cx="18" cy="4" r="1.5" fill={SILVER} /><path d="M10.5 10.5c.5-3 3.5-4.8 7.5-4.8s7 1.8 7.5 4.8z" fill={SILVER} /><path d="M10.5 10.5h15c.5 8 .5 18-7.5 18s-8-10-7.5-18z" fill={SILVER} /><path d="M16 28.5h4l1.5 5.5h-7z" fill={SILVER} /><path d="M10.5 40c0-4 2.5-6 7.5-6s7.5 2 7.5 6z" fill={SILVER} /></>,
    WTA: null,
  },
};

export function Trophy({ slam, tour, size }: { slam: Slam; tour: Tour; size: number }) {
  // The US Open gives both champions the same cup.
  return (
    <svg aria-hidden="true" width={(size * 36) / 41} height={size} viewBox="0 0 36 41" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
      {DRAWN[slam][tour] ?? DRAWN[slam].ATP}
    </svg>
  );
}
