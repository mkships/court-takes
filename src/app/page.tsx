import { Suspense } from "react";
import { Icon } from "@/components/Icon";
import { LocalTime } from "@/components/LocalTime";
import { SavedTakes } from "@/components/SavedTakes";
import { SubHeader } from "@/components/SubHeader";
import { longDay } from "@/lib/recap/day";
import { titlesInPlay } from "@/lib/titles/load";
import { eightOf, getToday } from "@/lib/today";
import { Arguments } from "./_today/Arguments";
import { DailyEight } from "./_today/DailyEight";
import { MatchOfTheDay } from "./_today/MatchOfTheDay";
import { OtherMatches } from "./_today/OtherMatches";
import { Progress } from "./_today/Progress";
import { Scoreboard } from "./_today/Scoreboard";
import { YourPlayers } from "./_today/YourPlayers";
import styles from "./_today/today.module.css";

export default async function Today() {
  const day = await getToday();
  const titles = await titlesInPlay(day.practice);
  const eight = eightOf(day);
  const rest = day.matches.filter((m) => !day.eight.includes(m.id));
  const { event, updatedAt } = day;
  // A day with several tournaments can have several surfaces, and then each match says its own.
  const oneSurface = eight.every((m) => !m.surface || m.surface === event.surface);
  const which = { id: day.id, practice: day.practice };

  return (
    <>
      <SubHeader>
        <strong>{day.practice ? "Practice day" : longDay(day.id)}</strong>
        <span>
          {event.name}
          {day.practice && <i data-extra> {day.season}</i>}
        </span>
        {day.practice && <span>{event.round}</span>}
        {oneSurface && (
          <span>
            <Icon name={event.surface} />
            {event.surface[0].toUpperCase() + event.surface.slice(1)}
            <i data-extra>court</i>
          </span>
        )}
        {updatedAt && (
          <span>
            Scores from <LocalTime iso={updatedAt} show="clock" />
          </span>
        )}
      </SubHeader>
      <div className={`wrap ${styles.page}`}>
        {!day.practice && (
          <Suspense>
            <SavedTakes matchIds={day.matches.map((m) => m.id)} />
          </Suspense>
        )}
        <div className={styles.title} id="daily-eight">
          <div className={styles.top}>
            <h1>The Daily Eight</h1>
            <Progress eight={eight} />
          </div>
          <p>{day.practice ? "Pick a real round from January, then see what happened. Practice picks don’t count." : "The same matches for every fan. Each one takes picks until it could start."}</p>
          <Suspense>
            <YourPlayers />
          </Suspense>
        </div>
        <div className={styles.lead}>
          <div className={styles.match}>
            <MatchOfTheDay day={which} match={eight[0]} surface={event.surface} />
          </div>
          <aside className={styles.side} aria-label="Scoreboard and talking points">
            <Scoreboard day={which} eight={eight} />
            <Arguments eight={eight} rest={rest} titles={titles} />
          </aside>
        </div>
        <DailyEight day={which} eight={eight} />
        {rest.length > 0 && (
          <section className={styles.others}>
            <h2>{day.practice ? `Other matches in ${event.round.toLowerCase()}` : "Other matches"}</h2>
            <OtherMatches day={which} matches={rest} />
          </section>
        )}
      </div>
    </>
  );
}
