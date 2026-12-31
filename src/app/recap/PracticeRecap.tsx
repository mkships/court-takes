"use client";

import Link from "next/link";
import type { EightDay } from "@/lib/recap/day";
import { useTakes } from "@/lib/takes";
import { RecapView } from "./RecapView";
import styles from "./recap.module.css";

/** Practice picks live only in the browser, so this recap is put together there. */
export function PracticeRecap({ dayId, day }: { dayId: string; day: EightDay }) {
  const { picks, revealed } = useTakes();
  if (!revealed.includes(dayId))
    return (
      <>
        <h1>Practice day recap</h1>
        <p className={styles.sub}>Pick the Daily Eight first. The results are waiting behind it.</p>
        <Link href="/" className={styles.cta}>
          Make my takes
        </Link>
      </>
    );
  return <RecapView day={day} picks={picks} fans={{}} />;
}
