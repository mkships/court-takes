import { eightOf, getToday } from "@/lib/today";
import { Arguments } from "./_today/Arguments";
import { DailyEight, MatchOfTheDay, Progress } from "./_today/DailyEight";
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
      <div className={styles.stands}>
        <div className="wrap">
          <p className={styles.event}>
            <strong>{day.practice ? "Practice day" : "Today"}</strong>
            <span>
              {event.name} {day.season}
            </span>
            <span className={styles.wide}>{event.city}</span>
            <span className={styles.wide}>{event.round}</span>
          </p>
          <div className={styles.title} id="daily-eight">
            <h1>The Daily Eight</h1>
            <Progress eight={eight} />
          </div>
          <MatchOfTheDay dayId={day.id} match={eight[0]} />
        </div>
      </div>
      <div className={`wrap ${styles.page}`}>
        <div className={styles.main}>
          <p className={styles.practice}>
            The net stands where the model puts it, so the favourite gets more of the court.
            {day.practice && " Today is practice: a real round from January, with chances from before it began."}
          </p>
          <DailyEight dayId={day.id} eight={eight} />
        </div>
        <aside className={styles.side} aria-label="Scoreboard and talking points">
          <Scoreboard dayId={day.id} eight={eight} />
          <Arguments eight={eight} rest={rest} />
        </aside>
        <section className={styles.rest}>
          <h2>Other matches in {event.round.toLowerCase()}</h2>
          <OtherMatches dayId={day.id} matches={rest} />
        </section>
      </div>
    </div>
  );
}
