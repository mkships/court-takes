"use client";

import { useState, type ReactNode } from "react";
import { Switch } from "./Switch";
import styles from "./record.module.css";

const TABS = [
  { value: "mine", label: "My Takes" },
  { value: "model", label: "Model’s Take" },
] as const;

export function RecordTabs({ start, mine, model }: { start: "mine" | "model"; mine: ReactNode; model: ReactNode }) {
  const [tab, setTab] = useState<"mine" | "model">(start);
  return (
    <>
      <div className={styles.tabs}>
        <Switch label="Whose record" options={TABS} value={tab} onChange={setTab} />
      </div>
      <div hidden={tab !== "mine"}>{mine}</div>
      <div hidden={tab !== "model"}>{model}</div>
    </>
  );
}
