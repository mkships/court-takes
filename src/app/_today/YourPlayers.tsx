import { connection } from "next/server";
import { Icon } from "@/components/Icon";
import { LocalTime } from "@/components/LocalTime";
import { PillLink } from "@/components/Pill";
import pill from "@/components/Pill.module.css";
import { accountsReady } from "@/lib/account/auth";
import { soon } from "@/lib/follows/board";
import { myFollows } from "@/lib/follows/server";
import { loadBoard } from "@/lib/matches/read";
import styles from "./today.module.css";

const MOST = 3;

/** One line when a followed player is on court or plays within a day. The Daily Takes themselves are the same for every fan. */
export async function YourPlayers() {
  await connection();
  if (!accountsReady()) return null;
  const followed = await myFollows();
  if (!followed.length) return null;
  const matches = soon((await loadBoard()).rows, followed.map((p) => p.id), new Date().getTime());
  if (!matches.length) return null;
  const [first, rest] = [matches.slice(0, MOST), matches.slice(MOST)];
  return (
    <div className={styles.yours}>
      <b>Your players</b>
      {first.map((m) => (
        <Coming key={m.row.id} match={m} />
      ))}
      {rest.length > 0 && (
        <details>
          <summary className={pill.pill}>
            {rest.length} more
            <Icon name="down" size={16} />
          </summary>
          <div>
            {rest.map((m) => (
              <Coming key={m.row.id} match={m} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function Coming({ match: { row, player, opponent } }: { match: ReturnType<typeof soon>[number] }) {
  const words = (
    <>
      {player.short} v {opponent.short}, {row.status === "in_progress" ? "in progress" : <LocalTime iso={row.startsAt!} show="day" />}
    </>
  );
  return row.preview ? <PillLink href={`/match/${row.id}`}>{words}</PillLink> : <span>{words}</span>;
}
