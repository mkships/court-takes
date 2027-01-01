"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { SubHeader, SubNav } from "@/components/SubHeader";
import styles from "./record.module.css";

const TABS = [
  { value: "mine", label: "My Takes" },
  { value: "model", label: "CourtTake AI" },
] as const;

export type RecordTab = (typeof TABS)[number]["value"];

export const isRecordTab = (value: unknown): value is RecordTab => value === "mine" || value === "model";

/** The top of the page, with one of the two records below it. */
export function RecordFrame({ tab, onChoose, children }: { tab: RecordTab; onChoose?: (tab: RecordTab) => void; children: ReactNode }) {
  return (
    <>
      <SubHeader>
        <SubNav label="Track Record">
          {TABS.map(({ value, label }) => (
            <button key={value} type="button" aria-pressed={value === tab} onClick={() => onChoose?.(value)}>
              {label}
            </button>
          ))}
          <Link href="/leaderboard">Leaderboard</Link>
        </SubNav>
      </SubHeader>
      <div className={`wrap ${styles.page}`}>
        <h1>Track Record</h1>
        <p className={styles.promise}>Every take is locked before the match. Nothing is edited or removed, however bad it looks.</p>
        {children}
      </div>
    </>
  );
}

/** Both records are on the page, so a tap switches at once. The choice is in the address, so other pages can link to it. */
export function RecordTabs({ start, mine, model }: { start: RecordTab; mine: ReactNode; model: ReactNode }) {
  const search = useSearchParams();
  const show = search.get("show");
  const tab = isRecordTab(show) ? show : start;
  const choose = (value: RecordTab) => {
    const next = new URLSearchParams(search);
    next.set("show", value);
    window.history.pushState(null, "", `?${next}`);
  };
  return (
    <RecordFrame tab={tab} onChoose={choose}>
      <div hidden={tab !== "mine"}>{mine}</div>
      <div hidden={tab !== "model"}>{model}</div>
    </RecordFrame>
  );
}
