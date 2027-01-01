"use client";

import button from "@/components/Button.module.css";
import { Icon } from "@/components/Icon";
import pill from "@/components/Pill.module.css";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import { ShareDialog } from "@/components/ShareDialog";
import { Trophy } from "@/components/Trophy";
import { encodeCalls, isBye, whereIs } from "@/lib/draw/bracket";
import { shareDay } from "@/lib/draw/share";
import { isHot, scoreDraw } from "@/lib/draw/score";
import { boldCalls, reaches, roundWords } from "@/lib/draw/takes";
import { plural } from "@/lib/format";
import { startWith } from "@/lib/take-text";
import { chanceText } from "@/lib/titles/view";
import type { Slam } from "@/lib/what-if/why";
import { shortName } from "./Match";
import type { DrawState } from "./MyDraw";
import styles from "./my-draw.module.css";

const SLAMS: Slam[] = ["Australian Open", "Roland Garros", "Wimbledon", "US Open"];
const number = (n: number) => n.toLocaleString("en-GB");

/** Beside the draw: how far the fan is, who wins it all, and where they and CourtTake disagree. Then the score. */
export function Side({ state, onFill, onPlay, onAgain, onGo }: { state: DrawState; onFill: () => void; onPlay: (rounds: number) => void; onAgain: () => void; onGo: (match: number) => void }) {
  const { event, draw, slots, calls, model, results, places, count, complete, closed, over, rounds, out, reach } = state;
  const champion = calls.at(-1);
  const who = champion === null || champion === undefined ? undefined : draw.places[champion];
  const hot = calls.filter((c, m) => c !== null && !isBye(slots, m) && isHot(model, m, c)).length;
  const bold = boldCalls(slots, calls, model, reach).slice(0, 4);
  const mine = scoreDraw(slots, calls, model, results);
  const theirs = scoreDraw(slots, model, model, results);
  const gap = mine.points - theirs.points;
  const code = encodeCalls(calls);
  const slam = SLAMS.find((s) => event.name.startsWith(s));
  const title = `${event.name}, ${draw.tour === "ATP" ? "men’s" : "women’s"} draw`;

  return (
    <aside className={styles.side} aria-label="Your draw so far">
      <section className={styles.panel}>
        {closed ? (
          <>
            <h2>You against CourtTake</h2>
            <dl>
              <div data-mine>
                <dt>
                  You <small>{mine.right} right</small>
                </dt>
                <dd>{number(mine.points)}</dd>
              </div>
              <div>
                <dt>
                  CourtTake <small>{theirs.right} right</small>
                </dt>
                <dd>{number(theirs.points)}</dd>
              </div>
            </dl>
            <p aria-live="polite">
              {over
                ? gap > 0 ? `You beat CourtTake by ${number(gap)} points.` : gap < 0 ? `CourtTake won by ${number(-gap)} points.` : "You and CourtTake finished level."
                : `After ${roundWords(places, rounds - 1)}, out of ${mine.played} matches. You can still reach ${number(mine.most)}, and CourtTake ${number(theirs.most)}.`}
            </p>
          </>
        ) : (
          <>
            <h2>{complete ? "Your draw is in" : "Call the whole draw"}</h2>
            <p className={styles.count}>
              <b>{count.made}</b> of {count.of} matches
            </p>
            <p>
              {complete
                ? hot ? `${hot} ${plural(hot, "Hot Take")}. ${hot === 1 ? "That one decides" : "Those decide"} whether you beat CourtTake.` : "It’s the same as CourtTake’s, so you can only draw level. Change a call or two."
                : "Tap who wins, all the way to the champion. A right Hot Take is worth half as much again."}
            </p>
          </>
        )}
        {who && (
          <div className={styles.champion} data-out={out.has(champion!) || undefined}>
            {typeof who === "object" && <PlayerPhoto player={who} size={56} />}
            <div>
              <small>
                {slam && <Trophy slam={slam} tour={draw.tour} size={20} />}
                Your champion
              </small>
              <b>{shortName(who)}</b>
              <small>{out.has(champion!) ? "Out" : over ? "Won the title" : `CourtTake says ${chanceText(reach[champion!].at(-1)!)}`}</small>
            </div>
          </div>
        )}
        <div className={styles.actions}>
          {complete && !over && event.practice && (
            <button type="button" className={button.main} onClick={() => onPlay(rounds + 1)}>
              Play {roundWords(places, rounds)}
              <Icon name="arrow" size={18} />
            </button>
          )}
          {complete && code && (
            <ShareDialog
              day={shareDay(event.key, draw.tour)}
              code={code}
              className={button.quiet}
              title={`My Draw for the ${event.name}`}
              label="Share my draw"
              alt={`Share card with my draw for ${title}: ${shortName(who)} wins it`}
            />
          )}
          {!complete && (
            <button type="button" className={pill.pill} onClick={onFill}>
              <Icon name="withModel" size={16} />
              Favourites for everything left
            </button>
          )}
          {count.made > 0 && (
            <button type="button" className={pill.pill} onClick={onAgain}>
              <Icon name="again" size={16} />
              Start again
            </button>
          )}
        </div>
      </section>
      {bold.length > 0 && (
        <section className={styles.bold}>
          <h2>Where you disagree</h2>
          <ul>
            {bold.map(({ place, match, chance, points }) => {
              const name = startWith(shortName(draw.places[place]));
              const lost = out.has(place) && results[match] !== place;
              return (
                <li key={place}>
                  <button type="button" onClick={() => onGo(match)}>
                    <b data-out={lost || undefined}>
                      {name} {reaches(places, match)}
                    </b>
                    <small>{results[match] === place ? `It happened. ${number(points)} points.` : lost ? `Out in ${roundWords(places, lostIn(state, place))}.` : `CourtTake gives it ${chanceText(chance)}. Worth ${number(points)} points.`}</small>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {event.practice && <p className={styles.practice}>Test version, with the real draw of the {event.name}. It doesn’t count for anything.</p>}
    </aside>
  );
}

/** The round a player went out in. */
function lostIn({ places, results }: DrawState, place: number) {
  let round = 0;
  for (let m = 0; m < results.length; m++) if (results[m] === place) round = whereIs(places, m).round + 1;
  return round;
}
