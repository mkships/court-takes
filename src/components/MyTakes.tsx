"use client";

import Link from "next/link";
import { useTakes } from "@/lib/takes";
import styles from "./MyTakes.module.css";

/** How many of today's eight the fan has picked. */
export function MyTakes({ matchIds }: { matchIds: string[] }) {
  const { picks } = useTakes();
  const picked = matchIds.filter((id) => picks[id]).length;
  return (
    <Link href="/#daily-eight" className={styles.pill}>
      My Takes{" "}
      <span>
        {picked}/{matchIds.length}
      </span>
    </Link>
  );
}
