"use client";

import { useEffect } from "react";
import { adoptPicks } from "@/lib/takes";
import type { Side } from "@/lib/types";

export function AdoptTakes({ matchIds, saved }: { matchIds: string[]; saved: Record<string, Side> }) {
  useEffect(() => adoptPicks(matchIds, saved), [matchIds, saved]);
  return null;
}
