import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import type { Picks } from "@/lib/recap/day";
import { isDay } from "@/lib/recap/day";
import { loadMyDays } from "@/lib/recap/picks";
import { loadDays } from "@/lib/recap/read";
import { myRecord } from "@/lib/record/mine";
import { loadRecord, loadTakeDays } from "@/lib/record/read";
import { MineView } from "./MineView";
import { ModelView } from "./ModelView";
import { RecordTabs } from "./RecordTabs";
import styles from "./record.module.css";

export const metadata: Metadata = {
  title: "Track Record",
  description: "Every prediction the model has made, right and wrong, with your own takes beside it.",
};

export default function TrackRecordPage({ searchParams }: PageProps<"/track-record">) {
  return (
    <div className={`wrap ${styles.page}`}>
      <h1>Track Record</h1>
      <p className={styles.promise}>Every take is locked before the match. Nothing is edited or removed, however bad it looks.</p>
      <Suspense fallback={<p className={styles.muted}>Loading the record…</p>}>
        <Records searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Records({ searchParams }: Pick<PageProps<"/track-record">, "searchParams">) {
  await connection();
  const { before } = await searchParams;
  const from = typeof before === "string" && isDay(before) ? before : null;
  const [record, page, mine] = await Promise.all([loadRecord(), loadTakeDays(from), loadMine()]);
  // Paging through the model's list should not land on the fan's own tab.
  return <RecordTabs start={mine && !from ? "mine" : "model"} mine={<MineView record={mine} />} model={<ModelView record={record} page={page} from={from} />} />;
}

async function loadMine() {
  const list = await loadMyDays();
  if (list.length === 0) return null;
  const days = list.map((p) => p.day).sort();
  const picks: Picks = Object.fromEntries(list.map((p) => [p.matchId, p.side]));
  return myRecord(await loadDays(days[0], days[days.length - 1]), picks);
}
