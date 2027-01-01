import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { latestDay } from "@/lib/recap/read";
import { DayTabs } from "@/components/DayTabs";
import styles from "./recap.module.css";

export const metadata: Metadata = { title: "Daily recap", description: "How your takes and CourtTake AI's did on the Daily Takes." };

/** /recap always leads to the newest day with a result. */
export default function RecapIndex() {
  return (
    <>
      <DayTabs />
      <div className={`wrap ${styles.page}`}>
        <Suspense>
          <Latest />
        </Suspense>
      </div>
    </>
  );
}

async function Latest() {
  await connection();
  const day = await latestDay();
  if (day) redirect(`/recap/${day}`);
  return (
    <>
      <h1>Daily recap</h1>
      <p className={styles.sub}>The first recap appears once a Daily Takes match has finished.</p>
    </>
  );
}
