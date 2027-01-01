import "server-only";
import { fanTakes, myDays, myPicks } from "@/lib/takes/server";

/** The one place the recap, the share cards and Track Record get fans' picks from. */

/** The signed-in or guest fan's picks for these matches. */
export const loadMyPicks = myPicks;

/** Every Daily Takes pick this fan has made. */
export const loadMyDays = myDays;

/** How fans split on matches whose picks are locked. */
export const loadFanTakes = fanTakes;
