import { Suspense } from "react";
import { Icon } from "@/components/Icon";
import { LocalTime } from "@/components/LocalTime";
import { PillLink } from "@/components/Pill";
import { SavedTakes } from "@/components/SavedTakes";
import { SubHeader } from "@/components/SubHeader";
import { longDay } from "@/lib/recap/day";
import { titlesInPlay } from "@/lib/titles/load";
import { eightOf, getToday } from "@/lib/today";
import { Arguments } from "./_today/Arguments";
import { DailyEight } from "./_today/DailyEight";
import { DayPanel } from "./_today/DayPanel";
import { inOrder } from "./_today/order";
import { Onward, Standing } from "./_today/Onward";
import { OtherMatches } from "./_today/OtherMatches";
import { TitleRace } from "./_today/TitleRace";
import { YourPlayers } from "./_today/YourPlayers";
import styles from "./_today/today.module.css";

export default async function Today() {
  const day = await getToday();
  const titles = await titlesInPlay(day.practice);
  const eight = inOrder(eightOf(day));
  const rest = day.matches.filter((m) => !day.eight.includes(m.id));
  const { event, updatedAt } = day;
  // A day with several tournaments can have several surfaces, and then each match says its own.
  const oneSurface = eight.every((m) => !m.surface || m.surface === event.surface);
  const which = { id: day.id, practice: day.practice };

  return (
    <>
      <SubHeader>
        <strong>{day.practice ? "Practice day" : longDay(day.id)}</strong>
        <span data-long>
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
          <span data-extra>
            Scores updated <LocalTime iso={updatedAt} show="clock" />
          </span>
        )}
      </SubHeader>
      <div className={`wrap ${styles.page}`}>
        {!day.practice && (
          <Suspense>
            <SavedTakes matchIds={day.matches.map((m) => m.id)} />
          </Suspense>
        )}
        <div className={styles.game}>
          <DailyEight day={which} eight={eight} surface={event.surface} />
          <aside className={styles.side} aria-label="Your points and talking points">
            <div>
              <DayPanel day={which} eight={eight}>
                <Suspense fallback={<Onward />}>
                  <Standing />
                </Suspense>
              </DayPanel>
              <div>
                {titles && <TitleRace titles={titles} />}
                <Suspense>
                  <YourPlayers />
                </Suspense>
                <Arguments eight={eight} rest={rest} />
                {day.practice && (
                  <PillLink href="/my-draw" className={styles.toDraw}>
                    Call the whole draw
                  </PillLink>
                )}
              </div>
            </div>
          </aside>
        </div>
        <section className={styles.others}>
          {rest.length > 0 && (
            <>
              <h2>{day.practice ? `Other matches in ${event.round.toLowerCase()}` : "Other matches"}</h2>
              <OtherMatches day={which} matches={rest} />
            </>
          )}
          <PillLink onward href="/matches" className={styles.all}>
            All matches
          </PillLink>
          {updatedAt && (
            <p className={styles.updated}>
              Scores updated <LocalTime iso={updatedAt} show="clock" />
            </p>
          )}
        </section>
      </div>
    </>
  );
}
