import Link from "next/link";
import button from "@/components/Button.module.css";
import { Icon } from "@/components/Icon";
import { Mark } from "@/components/Mark";
import { PhotoPair } from "@/components/PlayerPhoto";
import { PlayerRow } from "@/components/PlayerRow";
import { ScorePanel } from "@/components/ScorePanel";
import { ShareButton } from "@/components/ShareButton";
import { ShareCardPreview } from "@/components/ShareCardPreview";
import {
  averageFan, dayLabel, fanShare, isOver, loserOf, setsOf, shortWeekday, summarise, verdict, weekday, weekRows, winnerOf, word,
  type DayMatch, type EightDay, type FanTakes, type Picks, type Summary, type Upset,
} from "@/lib/recap/day";
import { chanceOf, counts, isHotTake, modelPick, otherSide, settle } from "@/lib/scoring";
import { encodePicks, sharePath, UPSET } from "@/lib/share/code";
import { cardFor, cardText, cardTitle } from "@/lib/share/data";
import type { Tour } from "@/lib/types";
import { Clock } from "./Clock";
import styles from "./recap.module.css";

const OFFICIAL: Record<Tour, string> = {
  ATP: "https://www.atptour.com/en/scores/current",
  WTA: "https://www.wtatennis.com/scores",
};

const points = (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "point" : "points"}`;
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

interface Props {
  day: EightDay;
  /** The seven days around it, and those of them that have matches. Left out for a practice day. */
  week?: string[];
  days?: EightDay[];
  picks: Picks;
  fans: FanTakes;
}

export function RecapView({ day, week, days = [], picks, fans }: Props) {
  const summary = summarise(day, picks);
  const over = isOver(day);
  const name = day.practice ? "the practice day" : weekday(day.day);
  const { mine, model, finished, upset } = summary;
  const total = day.matches.length;
  const average = over ? averageFan(day.matches, fans) : null;

  return (
    <div className={styles.columns}>
      <div className={styles.main}>
        <header className={styles.head}>
          <h1>{over ? `How ${name} went` : `${name} so far`}</h1>
          <p className={styles.sub}>
            {dayLabel(day)}, {day.event.name}. {over ? (total === 1 ? "The match is finished." : `All ${word(total)} matches are finished.`) : `${finished} of ${total} finished.`}
            {!over && day.updatedAt && (
              <>
                {" "}
                Updated <Clock iso={day.updatedAt} />.
              </>
            )}
          </p>
        </header>
        <ScorePanel
          label="My Takes against the Model’s Take"
          left={{ label: "My Takes", figure: mine ? String(mine.right) : "–", detail: mine ? points(mine.points) : "No picks this day", mine: !!mine }}
          right={{ label: "Model’s Take", figure: String(model.right), detail: points(model.points) }}
          leftAhead={!!mine && mine.right > model.right}
          line={verdict(summary)}
          detail={detail(summary, total, average)}
        />
        {upset && <UpsetOfTheDay day={day.day} upset={upset} fans={fans} picks={picks} />}
        <section aria-labelledby="matches" className={styles.list}>
          <h2 id="matches">Match by match</h2>
          <ol>
            {day.matches.map((m) => (
              <Row key={m.id} m={m} picks={picks} fans={fans} hasPicks={!!mine} />
            ))}
          </ol>
        </section>
      </div>
      <div className={styles.side}>
        {mine && (
          <div className={styles.share}>
            <Share day={day} picks={picks} />
          </div>
        )}
        {week && <Week week={week} days={days} picks={picks} />}
        <section className={styles.next}>
          <h2>{day.practice ? "Fancy another go?" : over ? "Ready for the next eight?" : "The day isn’t over"}</h2>
          <p>{day.practice ? "Practice takes never count, so clear them and try again." : over ? "Anyone can pick, no account needed." : "Any match that hasn’t started is still open."}</p>
          <Link href="/" className={button.main}>
            {day.practice ? "Back to the Daily Eight" : "Make my takes"}
          </Link>
        </section>
      </div>
    </div>
  );
}

function detail({ mine, picked, left, stillToWin }: Summary, total: number, average: number | null) {
  if (left) return mine && stillToWin ? `Your unfinished picks are worth ${points(stillToWin)}.` : null;
  const partly = mine && picked < total ? `You picked ${word(picked)} of the ${word(total)}. ` : "";
  return `${partly}${average === null ? "" : `The average fan got ${average} right.`}` || null;
}

function UpsetOfTheDay({ day, upset: { match, winner, chance }, fans, picks }: { day: string; upset: Upset; fans: FanTakes; picks: Picks }) {
  const share = fanShare(fans, match.id, winner);
  const [won, lost] = [match[winner], match[otherSide(winner)]];
  const yours = picks[match.id] === winner;
  return (
    <section aria-labelledby="upset" className={styles.upset}>
      <h2 id="upset">Upset of the day</h2>
      <PhotoPair players={[won, lost]} />
      <div className={styles.story}>
        <div>
          <h3>
            The model gave {won.short} {chance}%. {won.short} beat {lost.short} anyway.
          </h3>
          {(share !== null || yours) && (
            <p className={styles.sub}>
              {share !== null && `${share}% of Fan Takes had it.`}
              {yours && " You had it."}
            </p>
          )}
        </div>
        <ShareButton path={sharePath(day, UPSET)} title={`${won.short} beat ${lost.short}. The model said ${chance}%`} className={button.quiet}>
          Share the upset
        </ShareButton>
      </div>
    </section>
  );
}

function Share({ day, picks }: { day: EightDay; picks: Picks }) {
  const code = encodePicks(day, picks);
  const card = cardFor(day, code);
  if (!card) return null;
  const title = cardTitle(card);
  return <ShareCardPreview day={day.day} code={code} title={title} label={isOver(day) ? "Share my result" : "Share my takes"} alt={`${title}. ${cardText(card)}`} />;
}

function Row({ m, picks, fans, hasPicks }: { m: DayMatch; picks: Picks; fans: FanTakes; hasPicks: boolean }) {
  const pick = picks[m.id];
  const favourite = modelPick(m);
  const mine = pick && settle(m, pick);
  const model = settle(m, favourite);
  const { outcome } = m;
  // The winner stands first, or the favourite until there is one.
  const first = outcome?.winner ?? favourite;
  return (
    <li>
      <div className={styles.players}>
        {[first, otherSide(first)].map((side) => (
          <PlayerRow
            key={side}
            player={m[side]}
            value={outcome ? outcome.kind !== "walkover" && <Sets score={outcome.score} won={side === first} /> : `${chanceOf(m, side)}%`}
            strong={side === first}
            mine={side === pick}
            lost={outcome && side !== first}
          />
        ))}
        {outcome && outcome.kind !== "walkover" && (
          <span className="srOnly">
            {m[first].short} won {outcome.score}
          </span>
        )}
      </div>
      <div className={styles.takes}>
        {hasPicks && <TakeLine name={pick ? m[pick].short : "No pick"} detail={pick && isHotTake(m, pick) ? "My Hot Take" : "My Take"} hot={!!pick && isHotTake(m, pick)} settled={mine || undefined} mine={!!pick} />}
        <TakeLine name={m[favourite].short} detail={`Model’s Take, ${chanceOf(m, favourite)}%`} settled={model} />
      </div>
      <Note m={m} fans={fans} />
    </li>
  );
}

/** What someone said about a match, and what it earned. */
function TakeLine({ name, detail, hot, settled, mine }: { name: string; detail: string; hot?: boolean; settled?: ReturnType<typeof settle>; mine?: boolean }) {
  return (
    <div className={styles.take} data-mine={mine || undefined}>
      <Mark result={settled?.result} />
      <span>
        <span className={styles.name}>{name}</span>
        <span className={styles.detail}>
          {hot && <Icon name="hotTake" size={18} />}
          {detail}
        </span>
      </span>
      {settled && settled.result !== "pending" && <span className={styles.points}>{settled.result === "void" ? "Void" : settled.points ? `+${settled.points}` : "0"}</span>}
    </div>
  );
}

/** One player's games in each set, with a lost tie-break's points raised beside them. */
function Sets({ score, won }: { score: string; won: boolean }) {
  return (
    <span className={styles.sets} aria-hidden="true">
      {setsOf(score).map((set, i) => {
        const [winner, loser, tiebreak] = (set.match(/\d+/g) ?? []).map(Number);
        const [games, other] = won ? [winner, loser] : [loser, winner];
        return (
          <span key={i} data-won={games > other || undefined}>
            {games}
            {tiebreak !== undefined && games < other && <sup>{tiebreak}</sup>}
          </span>
        );
      })}
    </span>
  );
}

function Note({ m, fans }: { m: DayMatch; fans: FanTakes }) {
  const { outcome } = m;
  if (!outcome)
    return (
      <p className={styles.note}>
        {m.inPlay ? (
          <>
            In progress.{" "}
            <a href={OFFICIAL[m.tour]} target="_blank" rel="noreferrer">
              Official live scores
            </a>
          </>
        ) : m.startsAt ? (
          <>
            Not before <Clock iso={m.startsAt} />
          </>
        ) : (
          "Not started"
        )}
      </p>
    );
  const winner = winnerOf(m)!.short;
  const share = fanShare(fans, m.id, outcome.winner);
  const notes = [
    outcome.kind === "walkover" && "Walkover, so it doesn’t count.",
    outcome.kind === "retired" && `${loserOf(m)!.short} retired${counts(outcome) ? "." : " in the first set, so it doesn’t count."}`,
    share !== null && `${share}% of Fan Takes had ${winner}.`,
  ].filter(Boolean);
  return notes.length ? <p className={styles.note}>{notes.join(" ")}</p> : null;
}

function Week({ week, days, picks }: { week: string[]; days: EightDay[]; picks: Picks }) {
  const rows = weekRows(week, days, picks);
  const sum = (key: "mine" | "model") => rows.reduce((n, r) => n + (r[key] ?? 0), 0);
  const played = rows.some((r) => r.mine !== null);
  if (!rows.some((r) => r.model !== null)) return null;
  const line = (label: string, key: "mine" | "model", other: "mine" | "model") => (
    <tr data-mine={key === "mine" || undefined}>
      <th scope="row">{label}</th>
      {rows.map((r) => (
        <td key={r.day} data-ahead={(r[key] ?? -1) > (r[other] ?? -1) ? "" : undefined}>
          {r[key] ?? "–"}
        </td>
      ))}
      <td>{sum(key)}</td>
    </tr>
  );
  const gap = sum("mine") - sum("model");
  return (
    <section aria-labelledby="week" className={styles.week}>
      <h2 id="week">This week</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Right</th>
            {rows.map((r) => (
              <th key={r.day} scope="col">
                {shortWeekday(r.day)}
              </th>
            ))}
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {played && line("Me", "mine", "model")}
          {line("Model", "model", "mine")}
        </tbody>
      </table>
      <p>
        {played && `${capital(gap === 0 ? "you are level this week" : `you ${gap > 0 ? "lead" : "trail"} by ${word(Math.abs(gap))} this week`)}. `}
        <Link href="/track-record">See the Track Record</Link>
      </p>
    </section>
  );
}
