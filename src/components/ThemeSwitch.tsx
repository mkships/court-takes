"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "./Icon";
import styles from "./ThemeSwitch.module.css";

type Theme = "day" | "night";

const read = (): Theme => (document.documentElement.dataset.theme === "night" ? "night" : "day");

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function choose(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // Storage is blocked: the choice lasts until the page closes.
  }
}

/** One small button that shows the theme a tap brings: a moon by day, a sun by night. */
export function ThemeSwitch() {
  const theme = useSyncExternalStore<Theme>(subscribe, read, () => "day");
  const night = theme === "night";
  return (
    <button type="button" aria-label="Night theme" aria-pressed={night} className={styles.switch} onClick={() => choose(night ? "day" : "night")}>
      <Icon name={night ? "sun" : "moon"} />
    </button>
  );
}
