import Link from "next/link";
import { connection } from "next/server";
import { LocalTime } from "@/components/LocalTime";
import { accountsReady } from "@/lib/account/auth";
import { soon } from "@/lib/follows/board";
import { myFollows } from "@/lib/follows/server";
import { loadBoard } from "@/lib/matches/read";
import styles from "./today.module.css";

const MOST = 3;

/** One line when a followed player is on court or plays within a day. The Daily Eight itself is the same for every fan. */
export async function YourPlayers() {
  await connection();
  if (!accountsReady()) return null;
  const followed = await myFollows();
  if (!followed.length) return null;
  const matches = soon((await loadBoard()).rows, followed.map((p) => p.id), new Date().getTime());
  if (!matches.length) return null;
  return (
    <p className={styles.yours}>
      <b>Your players</b>
      {matches.slice(0, MOST).map(({ row, player, opponent }) => {
        const names = `${player.short} v ${opponent.short}`;
        return (
          <span key={row.id}>
            {row.preview ? <Link href={`/match/${row.id}`}>{names}</Link> : names}, {row.status === "in_progress" ? "in progress" : <LocalTime iso={row.startsAt!} show="day" />}
          </span>
        );
      })}
      {matches.length > MOST && <Link href="/my-players">{matches.length - MOST} more</Link>}
    </p>
  );
}
