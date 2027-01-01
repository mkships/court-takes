import Link from "next/link";
import { connection } from "next/server";
import { Icon } from "@/components/Icon";
import { accountsReady } from "@/lib/account/auth";
import { currentFan } from "@/lib/account/session";
import { place, plural } from "@/lib/format";
import { leaderboard } from "@/lib/leaderboard/board";
import { streakOf } from "@/lib/takes/server";
import styles from "./today.module.css";

/**
 * What a day's points are for, under the day's score: they add up on the week's leaderboard, and every pick is kept in the Track Record.
 * Each line is the way there, and has the fan's own number once there is one.
 */
export function Onward({ week, record }: { week?: string; record?: string }) {
  return (
    <div className={styles.onward}>
      <h3>Where your points go</h3>
      <Link href="/leaderboard">
        <Icon name="points" />
        <span>
          <b>Leaderboard</b>
          <small>{week ?? "Points add up over the week."}</small>
        </span>
        <Icon name="next" size={18} />
      </Link>
      <Link href="/track-record?show=mine">
        <Icon name="record" />
        <span>
          <b>Track Record</b>
          <small>{record ?? "Every pick is kept, and your streak."}</small>
        </span>
        <Icon name="next" size={18} />
      </Link>
    </div>
  );
}

/** The same two lines with the fan's week and streak. A visitor who hasn't picked yet gets the plain ones. */
export async function Standing() {
  await connection();
  const fan = accountsReady() ? await currentFan() : undefined;
  if (!fan) return <Onward />;
  // The score beside it must not wait or fail for these two numbers.
  const [streak, board] = await Promise.all([streakOf(fan.id), leaderboard("week", fan.id)]).catch(() => []);
  const mine = board && (board.you ?? [...board.top, ...board.around].find((row) => row.you));
  return (
    <Onward
      week={mine ? `${mine.points.toLocaleString("en")} ${plural(mine.points, "point")} this week, ${place(mine.rank)}${fan.guest ? " if you join" : ""}.` : undefined}
      record={streak && streak.current > 1 ? `${streak.current} days in a row, and every pick.` : undefined}
    />
  );
}
