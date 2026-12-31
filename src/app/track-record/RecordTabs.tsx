"use client";

import { useState, type ReactNode } from "react";
import { Choice, SubHeader } from "@/components/SubHeader";
import styles from "./record.module.css";

const TABS = [
  { value: "mine", label: "My Takes" },
  { value: "model", label: "Model’s Take" },
] as const;

export function RecordTabs({ start, mine, model }: { start: "mine" | "model"; mine: ReactNode; model: ReactNode }) {
  const [tab, setTab] = useState<"mine" | "model">(start);
  return (
    <>
      <SubHeader>
        <Choice label="Whose record" options={TABS} value={tab} onChange={setTab} />
      </SubHeader>
      <div className={`wrap ${styles.page}`}>
        <h1>Track Record</h1>
        <p className={styles.promise}>Every take is locked before the match. Nothing is edited or removed, however bad it looks.</p>
        <div hidden={tab !== "mine"}>{mine}</div>
        <div hidden={tab !== "model"}>{model}</div>
      </div>
    </>
  );
}
