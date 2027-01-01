"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import button from "@/components/Button.module.css";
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
        <p className={styles.sub}>Pick the Daily Takes first. The results are waiting behind them.</p>
        <Link href="/" className={button.main}>
          Make my takes
          <Icon name="arrow" size={18} />
        </Link>
      </>
    );
  return <RecapView day={day} picks={picks} fans={{}} />;
}
