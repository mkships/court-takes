import { eightOf, getToday } from "@/lib/today";
import { Arguments } from "./_today/Arguments";
import { DailyEight, Progress } from "./_today/DailyEight";
import { OtherMatches } from "./_today/OtherMatches";
import { Scoreboard } from "./_today/Scoreboard";
import styles from "./_today/today.module.css";

export default async function Today() {
  const day = await getToday();
  const eight = eightOf(day);
  const rest = day.matches.filter((m) => !day.eight.includes(m.id));
  const { event } = day;

  return (
    <div data-surface={event.surface}>
      <div className={styles.strip}>
        <div className={`wrap ${styles.stripRow}`}>
          <strong>{day.practice ? "Practice day" : "Today"}</strong>
          <span>
            {event.name} {day.season}, {event.city}
          </span>
          <span className={styles.wide}>{event.round}</span>
          <span className={styles.wide}>{event.surface[0].toUpperCase() + event.surface.slice(1)} court</span>
        </div>
      </div>
      <div className={`wrap ${styles.page}`}>
        <div className={styles.main}>
          <div className={styles.title} id="daily-eight">
            <h1>The Daily Eight</h1>
            <Progress eight={eight} />
          </div>
          {day.practice && <p className={styles.practice}>Our live schedule isn’t ready yet, so practise on a real round from January. The chances use only what was known before it began.</p>}
          <DailyEight dayId={day.id} eight={eight} />
        </div>
        <aside className={styles.side} aria-label="Scoreboard and talking points">
          <Scoreboard dayId={day.id} eight={eight} />
          <Arguments eight={eight} rest={rest} />
        </aside>
        <section className={styles.main}>
          <h2>Other matches in {event.round.toLowerCase()}</h2>
          <OtherMatches dayId={day.id} matches={rest} />
        </section>
      </div>
    </div>
  );
}
