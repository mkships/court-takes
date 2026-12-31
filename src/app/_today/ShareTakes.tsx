import { ShareCardPreview } from "@/components/ShareCardPreview";
import { PRACTICE, type Picks } from "@/lib/recap/day";
import { encodePicks } from "@/lib/share/code";
import type { BoardMatch } from "@/lib/types";
import styles from "./today.module.css";

/** The card for a full set of picks, shown once all eight are in. */
export function ShareTakes({ eight, picks }: { eight: BoardMatch[]; picks: Picks }) {
  const code = encodePicks({ matches: eight.map((m, i) => ({ ...m, position: i + 1 })) }, picks);
  const names = eight.map((m) => m[picks[m.id]].short).join(", ");
  return (
    <div className={styles.share}>
      <ShareCardPreview day={PRACTICE} code={code} title="My takes on the Daily Eight" label="Share my takes" alt={`Share card with my takes: ${names}`} />
    </div>
  );
}
