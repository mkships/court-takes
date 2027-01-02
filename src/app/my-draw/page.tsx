import type { Metadata } from "next";
import { practiceDraw } from "@/lib/draw/load";
import { MyDraw } from "./MyDraw";

export const metadata: Metadata = {
  title: "My Draw",
  description: "Call every match of the tournament, from round 1 to the champion, and see if your draw beats CourtTake AI’s.",
};

export default function MyDrawPage() {
  return <MyDraw event={practiceDraw} />;
}
