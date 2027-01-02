import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { isDay, longDay, PRACTICE, practiceDay, upsetOf, weekOf } from "@/lib/recap/day";
import { loadFanTakes, loadMyPicks } from "@/lib/recap/picks";
import { loadDay, loadDays } from "@/lib/recap/read";
import { imagePath, UPSET } from "@/lib/share/code";
import { cardFor, cardTitle } from "@/lib/share/data";
import { PRACTICE_DAY } from "@/lib/today";
import { PracticeRecap } from "../PracticeRecap";
import { RecapView } from "../RecapView";
import { DayTabs } from "@/components/DayTabs";
import styles from "../recap.module.css";

export async function generateMetadata({ params }: PageProps<"/recap/[day]">): Promise<Metadata> {
  const { day } = await params;
  if (day === PRACTICE) return { title: "Practice day recap", robots: { index: false } };
  const found = isDay(day) ? await loadDay(day) : null;
  if (!found) return { title: "Daily recap", robots: { index: false } };
  const title = `Recap: ${longDay(day)}`;
  const upset = upsetOf(found.matches) && cardFor(found, UPSET);
  const description = upset ? `${cardTitle(upset)}. See how CourtTake AI and the fans did on the Daily Takes.` : "How CourtTake AI and the fans did on the Daily Takes.";
  return {
    title,
    description,
    openGraph: { title, description, ...(upset && { images: [{ url: imagePath(day, UPSET, "wide"), width: 1200, height: 630 }] }) },
    twitter: { card: "summary_large_image" },
  };
}

export default function RecapPage({ params }: PageProps<"/recap/[day]">) {
  return (
    <>
      <DayTabs />
      <div className={`wrap ${styles.page}`}>
        <Suspense fallback={<p className={styles.sub}>Loading the recap…</p>}>
          <Recap params={params} />
        </Suspense>
      </div>
    </>
  );
}

async function Recap({ params }: Pick<PageProps<"/recap/[day]">, "params">) {
  await connection();
  const { day } = await params;
  if (day === PRACTICE) return <PracticeRecap dayId={PRACTICE_DAY.id} day={practiceDay(PRACTICE_DAY, true)} />;
  const week = isDay(day) ? weekOf(day) : [];
  const days = week.length ? await loadDays(week[0], week[6]) : [];
  const found = days.find((d) => d.day === day);
  if (!found)
    return (
      <>
        <h1>No Daily Takes here</h1>
        <p className={styles.sub}>{isDay(day) ? `There were no matches on ${longDay(day)}, or they haven’t been picked yet.` : "That isn’t a day we know."}</p>
      </>
    );
  const ids = days.flatMap((d) => d.matches.map((m) => m.id));
  const [picks, fans] = await Promise.all([loadMyPicks(ids), loadFanTakes(found.matches.map((m) => m.id))]);
  return <RecapView day={found} week={week} days={days} picks={picks} fans={fans} />;
}
