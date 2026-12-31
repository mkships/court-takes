"use client";

import { useEffect } from "react";
import { adoptPicks } from "@/lib/takes";
import type { Reason } from "@/lib/takes/reasons";
import type { Side } from "@/lib/types";

export function AdoptTakes({ matchIds, picks, reasons }: { matchIds: string[]; picks: Record<string, Side>; reasons: Record<string, Reason> }) {
  useEffect(() => adoptPicks(matchIds, picks, reasons), [matchIds, picks, reasons]);
  return null;
}
