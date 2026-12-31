import Link from "next/link";
import type { ReactNode } from "react";
import { Flag } from "@/components/Flag";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import styles from "./h2h.module.css";

interface Side {
  id: string;
  name: string;
  short: string;
  country: string | null;
}

/** Two players facing each other in one row, with their wins in the middle. The whole row opens their head-to-head. */
export function Pairing({ a, b, wins, children }: { a: Side; b: Side; wins?: [number, number]; children: ReactNode }) {
  return (
    <li>
      <Link className={styles.pairing} href={`/h2h/${a.id}/${b.id}`} prefetch={false}>
        <PlayerPhoto player={a} size={44} className={styles.small} />
        <span className={styles.who}><b>{a.short}</b><Flag country={a.country ?? undefined} width={18} /></span>
        <span className={styles.wins}>
          {wins && wins[0] + wins[1] > 0 ? <><b data-ahead={wins[0] >= wins[1]}>{wins[0]}</b><i>–</i><b data-ahead={wins[1] >= wins[0]}>{wins[1]}</b></> : "v"}
          <small>{children}</small>
        </span>
        <span className={styles.who}><b>{b.short}</b><Flag country={b.country ?? undefined} width={18} /></span>
        <PlayerPhoto player={b} size={44} className={styles.small} />
      </Link>
    </li>
  );
}
