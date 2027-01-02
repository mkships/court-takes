import practice from "@/data/practice-draw.json";
import type { FanDrawEvent } from "./types";

/** The Australian Open 2026, to try the game with while no real draw is open. */
export const practiceDraw = practice as unknown as FanDrawEvent;
