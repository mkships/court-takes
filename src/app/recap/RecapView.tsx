import Link from "next/link";
import { Mark } from "@/components/Mark";
import { ScoreCourt } from "@/components/ScoreCourt";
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
    <div data-surface={day.event.surface} className={styles.columns}>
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
        <ScoreCourt
          label="My Takes against the Model’s Take"
          left={{ label: "My Takes", figure: mine ? String(mine.right) : "–", detail: mine ? points(mine.points) : "No picks this day" }}
          right={{ label: "Model’s Take", figure: String(model.right), detail: points(model.points) }}
          leftAhead={!!mine && mine.right > model.right}
          line={verdict(summary)}
          detail={detail(summary, total, average)}
        />
        {upset && <UpsetOfTheDay day={day.day} upset={upset} fans={fans} picks={picks} />}
        <section aria-labelledby="matches" className={styles.list}>
          <h2 id="matches">Match by match</h2>
          <Matches day={day} picks={picks} fans={fans} hasPicks={!!mine} />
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
          <Link href="/" className={styles.cta}>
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
  const [won, lost] = [match[winner].short, match[otherSide(winner)].short];
  const yours = picks[match.id] === winner;
  return (
    <section aria-labelledby="upset" className={styles.upset}>
      <span className={`figures ${styles.upsetFigure}`}>{chance}%</span>
      <div>
        <h2 id="upset">Upset of the day</h2>
        <p className={`figures ${styles.upsetNames}`}>
          {won} beat {lost}
        </p>
        <p className={styles.sub}>
          The model gave {won} {chance}%.{share !== null && ` ${share}% of Fan Takes had it.`}
          {yours && " You had it."}
        </p>
      </div>
      <ShareButton path={sharePath(day, UPSET)} title={`${won} beat ${lost}. The model said ${chance}%`} className={styles.secondary}>
        Share the upset
      </ShareButton>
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

function Matches({ day, picks, fans, hasPicks }: { day: EightDay; picks: Picks; fans: FanTakes; hasPicks: boolean }) {
  const hasFans = day.matches.some((m) => m.outcome && fanShare(fans, m.id, m.outcome.winner) !== null);
  return (
    <ol className={styles.matches} data-picks={hasPicks ? "" : undefined}>
      {day.matches.map((m) => (
        <Row key={m.id} m={m} picks={picks} fans={fans} hasPicks={hasPicks} hasFans={hasFans} />
      ))}
    </ol>
  );
}

function Row({ m, picks, fans, hasPicks, hasFans }: { m: DayMatch; picks: Picks; fans: FanTakes; hasPicks: boolean; hasFans: boolean }) {
  const pick = picks[m.id];
  const favourite = modelPick(m);
  const mine = pick && settle(m, pick);
  const share = m.outcome ? fanShare(fans, m.id, m.outcome.winner) : null;
  return (
    <li>
      <div className={styles.result}>
        {m.outcome ? (
          <p>
            <span className={`figures ${styles.name}`}>{winnerOf(m)!.short}</span> beat {loserOf(m)!.short}
          </p>
        ) : (
          <p>
            <span className={`figures ${styles.name}`}>{m[favourite].short}</span> v {m[otherSide(favourite)].short}
          </p>
        )}
        <p className={styles.score}>
          <Score m={m} />
        </p>
      </div>
      {hasPicks && (
        <div className={styles.take}>
          <span className={styles.who}>My Takes</span>
          <Mark result={mine ? mine.result : undefined} />
          <span>
            {pick ? m[pick].short : "No pick"} {pick && isHotTake(m, pick) && <span className={styles.hot}>Hot Take</span>}
          </span>
        </div>
      )}
      <div className={styles.take}>
        <span className={styles.who}>Model’s Take</span>
        <Mark result={settle(m, favourite).result} />
        <span>
          {m[favourite].short} <span className={styles.chance}>{chanceOf(m, favourite)}%</span>
        </span>
      </div>
      {hasFans && (
        <p className={styles.fans}>
          {share !== null && (
            <>
              <span>Fan Takes</span> {share}% {winnerOf(m)!.short}
            </>
          )}
        </p>
      )}
      {hasPicks && <p className={`figures ${styles.points}`}>{!mine || mine.result === "pending" ? "–" : mine.result === "void" ? "void" : mine.points ? `+${mine.points}` : "0"}</p>}
    </li>
  );
}

function Score({ m }: { m: DayMatch }) {
  const { outcome } = m;
  if (!outcome)
    return m.inPlay ? (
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
    );
  if (outcome.kind === "walkover") return "Walkover, so it doesn’t count";
  return (
    <>
      {setsOf(outcome.score).map((set, i) => (
        <span key={i}>{set}</span>
      ))}
      {outcome.kind === "retired" && <span>{counts(outcome) ? "Retired" : "Retired in the first set, so it doesn’t count"}</span>}
    </>
  );
}

function Week({ week, days, picks }: { week: string[]; days: EightDay[]; picks: Picks }) {
  const rows = weekRows(week, days, picks);
  const sum = (key: "mine" | "model") => rows.reduce((n, r) => n + (r[key] ?? 0), 0);
  const played = rows.some((r) => r.mine !== null);
  if (!rows.some((r) => r.model !== null)) return null;
  const line = (label: string, key: "mine" | "model", other: "mine" | "model") => (
    <tr>
      <th scope="row">{label}</th>
      {rows.map((r) => (
        <td key={r.day} data-ahead={(r[key] ?? -1) > (r[other] ?? -1) ? "" : undefined}>
          {r[key] ?? "–"}
        </td>
      ))}
      <td className="figures">{sum(key)}</td>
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
