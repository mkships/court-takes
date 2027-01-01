import Link from "next/link";
import { PillLink } from "@/components/Pill";
import { LocalTime } from "@/components/LocalTime";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import { sideOf } from "@/lib/follows/board";
import { newsOf, type LastResult, type News } from "@/lib/follows/news";
import type { PlayerChoice } from "@/lib/follows/server";
import type { BoardRow } from "@/lib/matches/board";
import { otherSide } from "@/lib/scoring";
import { myPicks } from "@/lib/takes/server";
import { getToday } from "@/lib/today";
import type { Side } from "@/lib/types";
import styles from "./my-players.module.css";

/** Each followed player's next match, or their last result while there is none. */
export async function WhatsNext({ followed }: { followed: PlayerChoice[] }) {
  if (!followed.length) return null;
  const now = new Date().getTime();
  const [news, day] = await Promise.all([newsOf(followed, now), getToday()]);
  const picks = await myPicks(news.flatMap(({ next }) => (next ? [next.id] : [])));
  return (
    <section aria-labelledby="next" className={styles.next}>
      <h2 id="next">What’s next for them</h2>
      <ul>
        {news.map((item) => (
          <li key={item.player.id}>
            <PlayerPhoto player={item.player} size={48} />
            <div className={styles.who}>
              <Link href={`/player/${item.player.id}`} prefetch={false}>
                {item.player.name}
              </Link>
              <small>{item.next ? <Coming row={item.next} id={item.player.id} /> : item.last ? said(item.last) : "No matches yet."}</small>
            </div>
            <Turn item={item} pick={item.next && picks[item.next.id]} inEight={!!item.next && day.eight.includes(item.next.id)} now={now} />
          </li>
        ))}
      </ul>
    </section>
  );
}

const Coming = ({ row, id }: { row: BoardRow; id: string }) => `Against ${row[otherSide(sideOf(row, id)!)].name}, ${row.event.name}, ${row.round.toLowerCase()}`;

const said = ({ won, opponent, score, event, round }: LastResult) =>
  `${won ? "Beat" : "Lost to"} ${opponent}${score ? ` ${score}` : " by walkover"}, ${event}, ${round.toLowerCase()}`;

function Turn({ item: { next }, pick, inEight, now }: { item: News; pick?: Side; inEight: boolean; now: number }) {
  if (!next) return <p className={styles.turn}>Last result</p>;
  const open = next.status === "scheduled" && next.chanceA !== null && !!next.startsAt && Date.parse(next.startsAt) > now;
  const href = next.preview ? `/match/${next.id}` : inEight ? "/#daily-takes" : undefined;
  return (
    <p className={styles.turn}>
      <b>{next.status === "in_progress" ? "In progress" : next.startsAt ? <LocalTime iso={next.startsAt} show="day" /> : "Time not set"}</b>
      {href && <PillLink small onward={open && !pick} href={href}>{pick ? `You picked ${next[pick].short}` : open ? "Make your pick" : "See the match"}</PillLink>}
    </p>
  );
}
