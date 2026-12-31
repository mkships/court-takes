import type { Metadata } from "next";
import { RankingsPage } from "../RankingsPage";

export const metadata: Metadata = {
  title: "WTA rankings",
  description: "The official WTA ranking beside our Elo list, updated every week. Open any player since 1968.",
};

export default function WtaRankings() {
  return <RankingsPage tour="WTA" />;
}
