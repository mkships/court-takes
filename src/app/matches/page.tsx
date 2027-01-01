import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { SavedTakes } from "@/components/SavedTakes";
import { SubHeader } from "@/components/SubHeader";
import { accountsReady } from "@/lib/account/auth";
import { myFollows } from "@/lib/follows/server";
import { loadBoard } from "@/lib/matches/read";
import { loadTitles, practiceTitles } from "@/lib/titles/load";
import { practiceBoard } from "@/lib/titles/practice";
import { BoardView } from "./BoardView";
import styles from "./matches.module.css";

export const metadata: Metadata = {
  title: "All matches",
  description: "Every ATP and WTA match of the day in your own timezone, with CourtTake AI's call on each.",
};

export default function MatchesPage() {
  return (
    <Suspense fallback={<Waiting>Loading matches…</Waiting>}>
      <Matches />
    </Suspense>
  );
}

async function Matches() {
  await connection();
  if (!process.env.DATABASE_URL) return <BoardView {...practiceBoard(new Date())} titles={[practiceTitles[0].key]} followed={[]} practice />;
  const [board, titles, followed] = await Promise.all([loadBoard(), loadTitles(), accountsReady() ? myFollows() : []]);
  return (
    <>
      {/* A pick made on another device shows here too. */}
      <Suspense>
        <SavedTakes matchIds={board.rows.filter((r) => r.chanceA !== null).map((r) => r.id)} />
      </Suspense>
      <BoardView board={board} now={new Date().toISOString()} titles={titles.map((e) => e.key)} followed={followed.map((p) => p.id)} />
    </>
  );
}

function Waiting({ children }: { children: string }) {
  return (
    <>
      <SubHeader>
        <span>ATP and WTA, in your own time</span>
      </SubHeader>
      <div className={`wrap ${styles.page}`}>
        <h1>Matches</h1>
        <p className={styles.empty}>{children}</p>
      </div>
    </>
  );
}
