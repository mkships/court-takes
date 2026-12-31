import { Suspense } from "react";
import { LocalTime } from "@/components/LocalTime";
import { SavedTakes } from "@/components/SavedTakes";
import { longDay } from "@/lib/recap/day";
import { eightOf, getToday } from "@/lib/today";
import { Arguments } from "../../_today/Arguments";
import { DailyEight } from "../../_today/DailyEight";
import { MatchOfTheDay } from "../../_today/MatchOfTheDay";
import { OtherMatches } from "../../_today/OtherMatches";
import { Scoreboard } from "../../_today/Scoreboard";
import styles from "../../_today/today.module.css";

export const generateStaticParams = () => ["whole", "clay", "grass", "buttons"].map((v) => ({ v }));
export default async function Today({ params }: { params: Promise<{ v: string }> }) {
  const { v } = await params;
  const court = v === "buttons" ? "buttons" : "whole";
  const surface = v === "clay" || v === "grass" ? v : "hard";
  const day = await getToday();
  const eight = eightOf(day);
  const rest = day.matches.filter((m) => !day.eight.includes(m.id));
  const { event, updatedAt } = day;
  const which = { id: day.id, practice: day.practice };

  return (
    <div className={`wrap ${styles.page}`}>
      {!day.practice && (
        <Suspense>
          <SavedTakes matchIds={day.matches.map((m) => m.id)} />
        </Suspense>
      )}
      <div className={styles.title} id="daily-eight">
        <h1>The Daily Eight</h1>
        {day.practice ? (
          <p>
            Practice day, {event.name} {day.season}, {event.round.toLowerCase()}. Pick a real round from January, then see what happened. Practice picks don’t count.
          </p>
        ) : (
          <p>
            {longDay(day.id)}, {event.name}. Times are in your timezone.
            {updatedAt && (
              <>
                {" "}
                Scores updated at <LocalTime iso={updatedAt} show="clock" />.
              </>
            )}
          </p>
        )}
      </div>
      <div className={styles.lead}>
        <div className={styles.match}>
          <MatchOfTheDay day={which} match={eight[0]} court={court} surface={surface} />
        </div>
        <aside className={styles.side} aria-label="Scoreboard and talking points">
          <Scoreboard day={which} eight={eight} />
          <Arguments eight={eight} rest={rest} />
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
  );
}
