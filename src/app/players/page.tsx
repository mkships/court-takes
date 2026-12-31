import type { Metadata } from "next";
import { RankingsPage } from "./RankingsPage";

export const metadata: Metadata = {
  title: "ATP rankings",
  description: "The official ATP ranking beside our Elo list, updated every week. Open any player since 1968.",
};

export default function AtpRankings() {
  return <RankingsPage tour="ATP" />;
}
