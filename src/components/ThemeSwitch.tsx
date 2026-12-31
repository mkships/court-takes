"use client";

import { useSyncExternalStore } from "react";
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

const DRAW = { "aria-hidden": true, width: 20, height: 20, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.3, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** One small button that shows the theme a tap brings: a moon by day, a sun by night. */
export function ThemeSwitch() {
  const theme = useSyncExternalStore<Theme>(subscribe, read, () => "day");
  const night = theme === "night";
  return (
    <button type="button" aria-label="Night theme" aria-pressed={night} className={styles.switch} onClick={() => choose(night ? "day" : "night")}>
      <svg {...DRAW}>
        {night ? (
          <>
            <circle cx="8" cy="8" r="2.8" />
            <path d="M8 1.5v1.4M8 13.1v1.4M1.5 8h1.4M13.1 8h1.4M3.4 3.4l1 1M11.6 11.6l1 1M12.6 3.4l-1 1M4.4 11.6l-1 1" />
          </>
        ) : (
          <path d="M13.2 9.6A5.6 5.6 0 0 1 6.4 2.8a5.6 5.6 0 1 0 6.8 6.8Z" />
        )}
      </svg>
    </button>
  );
}
