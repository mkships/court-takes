"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "./Icon";

/** Opens the phone's share sheet. Where there is none, copies the link and says so. */
export function ShareButton({ path, title, className, children }: { path: string; title: string; className?: string; children: ReactNode }) {
  const [note, setNote] = useState<string>();

  async function share() {
    const url = new URL(path, location.origin).href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setNote("Link copied");
    } catch {
      setNote("Couldn’t copy the link");
    }
    setTimeout(() => setNote(undefined), 2500);
  }

  return (
    <button type="button" onClick={share} className={className}>
      <Icon name="share" size={18} />
      <span aria-live="polite">{note ?? children}</span>
    </button>
  );
}
