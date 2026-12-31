import { titlesInPlay } from "@/lib/titles/load";
import { eightOf, getToday } from "@/lib/today";
import { Arguments } from "./_today/Arguments";
import { DailyEight } from "./_today/DailyEight";
import { MatchOfTheDay } from "./_today/MatchOfTheDay";
import { OtherMatches } from "./_today/OtherMatches";
import { Scoreboard } from "./_today/Scoreboard";
import styles from "./_today/today.module.css";

export default async function Today() {
  const [day, titles] = await Promise.all([getToday(), titlesInPlay()]);
  const eight = eightOf(day);
  const rest = day.matches.filter((m) => !day.eight.includes(m.id));
  const { event } = day;

  return (
    <div className={`wrap ${styles.page}`}>
      <div className={styles.title} id="daily-eight">
        <h1>The Daily Eight</h1>
        <p>
          {day.practice && "Practice day, "}
          {event.name} {day.season}, {event.round.toLowerCase()}
          {day.practice && ". Pick a real round from January, then see what happened. Practice picks don’t count."}
        </p>
      </div>
      <div className={styles.lead}>
        <div className={styles.match}>
          <MatchOfTheDay dayId={day.id} match={eight[0]} />
        </div>
        <aside className={styles.side} aria-label="Scoreboard and talking points">
          <Scoreboard dayId={day.id} eight={eight} />
          <Arguments eight={eight} rest={rest} titles={titles} />
        </aside>
      </div>
      <DailyEight dayId={day.id} eight={eight} />
      <section className={styles.others}>
        <h2>Other matches in {event.round.toLowerCase()}</h2>
        <OtherMatches dayId={day.id} matches={rest} />
      </section>
    </div>
  );
}
