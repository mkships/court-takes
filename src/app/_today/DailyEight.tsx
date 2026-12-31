"use client";

import Link from "next/link";
import { Court } from "@/components/Court";
import { ShareTakes } from "./ShareTakes";
import { isHotTake } from "@/lib/scoring";
import { listOf, resultText, settledNote, stakes, takeNote } from "@/lib/take-text";
import { reveal, startAgain, useTakes } from "@/lib/takes";
import type { BoardMatch } from "@/lib/types";
import { PickButton } from "./PickButton";
import styles from "./today.module.css";

export function Progress({ eight }: { eight: BoardMatch[] }) {
  const { picks } = useTakes();
  const picked = eight.filter((m) => picks[m.id]).length;
  return (
    <p className={styles.progress}>
      <span className={styles.balls} aria-hidden="true">
        {eight.map((m, i) => (
          <i key={m.id} data-in={i < picked || undefined} />
        ))}
      </span>
      <strong>
        {picked} of {eight.length} picked
      </strong>
    </p>
  );
}

export function DailyEight({ dayId, eight }: { dayId: string; eight: BoardMatch[] }) {
  const { picks, revealed } = useTakes();
  const settled = revealed.includes(dayId);
  const [first, ...rest] = eight;
  const left = eight.filter((m) => !picks[m.id]).length;
  const hotTakes = eight.filter((m) => picks[m.id] && isHotTake(m, picks[m.id])).map((m) => m[picks[m.id]].short);

  return (
    <>
      <Court match={first} title="Match of the day" detail={`${first.tour}, best of ${first.bestOf}`} preview settled={settled} />
      <ul className={styles.rows}>
        {rest.map((m) => {
          const pick = picks[m.id];
          return (
            <li key={m.id} className={styles.row}>
              <div className={styles.when}>
                <b>{m.tour}</b> Best of {m.bestOf}
                <Link className={styles.preview} href={`/match/${m.id}`} aria-label={`Match preview: ${m.a.short} v ${m.b.short}`}>
                  Preview
                </Link>
              </div>
              <div className={styles.sides} role="group" aria-label={`${m.a.name} against ${m.b.name}`}>
                <PickButton match={m} side="a" pick={pick} settled={settled} />
                <PickButton match={m} side="b" pick={pick} settled={settled} />
              </div>
              <p className={styles.why}>
                {settled ? resultText(m) : m.why} <strong data-picked={!!pick || undefined}>{settled ? settledNote(m, pick) : pick ? takeNote(m, pick) : stakes(m)}</strong>
              </p>
            </li>
          );
        })}
      </ul>
      <div className={styles.finish} data-ready={(!left && !settled) || undefined}>
        {settled ? (
          <>
            <p>These are the real results from January.</p>
            <button type="button" className={styles.quiet} onClick={() => startAgain(dayId, eight.map((m) => m.id))}>
              Clear my picks and play again
            </button>
            <Link href="/recap/practice" className={styles.recap}>
              See the full recap
            </Link>
          </>
        ) : left ? (
          <p>{left === eight.length ? "Pick all eight, then see what really happened." : `${left} to go, then see what really happened.`}</p>
        ) : (
          <>
            <div>
              <h2>All eight are in</h2>
              <p>{hotTakes.length ? `Your Hot Takes: ${listOf(hotTakes)}.` : "No Hot Takes today. You went with the model."}</p>
            </div>
            <button type="button" className={styles.go} onClick={() => reveal(dayId)}>
              See what happened
            </button>
          </>
        )}
      </div>
      {!left && !settled && <ShareTakes eight={eight} picks={picks} />}
    </>
  );
}
