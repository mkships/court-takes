import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { loadBoard } from "@/lib/matches/read";
import { loadTitles } from "@/lib/titles/load";
import { BoardView } from "./BoardView";
import styles from "./matches.module.css";

export const metadata: Metadata = {
  title: "All matches",
  description: "Every ATP and WTA match of the day in your own timezone, with the model's take on each.",
};

export default function MatchesPage() {
  return (
    <div className={`wrap ${styles.page}`}>
      <h1>All matches</h1>
      <Suspense fallback={<p className={styles.empty}>Loading matches…</p>}>
        <Matches />
      </Suspense>
    </div>
  );
}

async function Matches() {
  await connection();
  if (!process.env.DATABASE_URL) return <p className={styles.empty}>The first matches are on their way.</p>;
  const [board, titles] = await Promise.all([loadBoard(), loadTitles()]);
  return <BoardView board={board} now={new Date().toISOString()} titles={titles.map((e) => e.key)} />;
}
