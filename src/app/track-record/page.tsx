import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { currentFan } from "@/lib/account/session";
import { addDays, weekOf } from "@/lib/leaderboard/period";
import type { Picks } from "@/lib/recap/day";
import { isDay } from "@/lib/recap/day";
import { loadMyDays } from "@/lib/recap/picks";
import { loadDays } from "@/lib/recap/read";
import { myRecord } from "@/lib/record/mine";
import { loadRecord, loadTakeDays } from "@/lib/record/read";
import type { Reason } from "@/lib/takes/reasons";
import { streakOf, takesSince } from "@/lib/takes/server";
import { MineView } from "./MineView";
import { ModelView } from "./ModelView";
import type { Recent } from "./RecentTakes";
import { RecordFrame, RecordTabs } from "./RecordTabs";
import styles from "./record.module.css";

export const metadata: Metadata = {
  title: "Track Record",
  description: "Every prediction CourtTake AI has made, right and wrong, with your own takes beside it.",
};

export default function TrackRecordPage({ searchParams }: PageProps<"/track-record">) {
  return (
    <Suspense
      fallback={
        <RecordFrame tab="model">
          <p className={styles.muted}>Loading the record…</p>
        </RecordFrame>
      }
    >
      <Records searchParams={searchParams} />
    </Suspense>
  );
}

async function Records({ searchParams }: Pick<PageProps<"/track-record">, "searchParams">) {
  await connection();
  const { before } = await searchParams;
  const from = typeof before === "string" && isDay(before) ? before : null;
  const [record, page, mine, recent] = await Promise.all([loadRecord(), loadTakeDays(from), loadMine(), loadRecent()]);
  // Paging through the model's list should not land on the fan's own.
  return <RecordTabs start={(mine || recent) && !from ? "mine" : "model"} mine={<MineView record={mine} recent={recent} />} model={<ModelView record={record} page={page} from={from} />} />;
}

async function loadMine() {
  const list = await loadMyDays();
  if (list.length === 0) return null;
  const days = list.map((p) => p.day).sort();
  const picks: Picks = Object.fromEntries(list.map((p) => [p.matchId, p.side]));
  const reasons: Record<string, Reason> = Object.fromEntries(list.flatMap((p) => (p.reason ? [[p.matchId, p.reason]] : [])));
  return myRecord(await loadDays(days[0], days[days.length - 1]), picks, reasons);
}

async function loadRecent(): Promise<Recent | null> {
  const fan = await currentFan();
  const streak = fan && (await streakOf(fan.id));
  const lastDay = streak?.marks.at(-1)?.day;
  if (!fan || !streak || !lastDay) return null;
  const from = addDays(weekOf(lastDay).from, -7);
  return { fan, streak, from, takes: await takesSince(fan.id, from) };
}
