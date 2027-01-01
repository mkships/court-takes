import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PillLink } from "@/components/Pill";
import { Ball } from "@/components/Ball";
import panel from "@/components/CourtPanel.module.css";
import { Scoreline } from "@/components/Scoreline";
import { SubHeader, SubNav } from "@/components/SubHeader";
import { accountsReady } from "@/lib/account/auth";
import { currentFan } from "@/lib/account/session";
import { dayName, plural } from "@/lib/format";
import { leaderboard, type Leaderboard, type Row } from "@/lib/leaderboard/board";
import styles from "./leaderboard.module.css";

export const metadata: Metadata = { title: "Leaderboard", description: "Who reads the Daily Takes best this week, and who is beating CourtTake AI." };

export default function LeaderboardPage({ searchParams }: PageProps<"/leaderboard">) {
  return (
    <>
      <SubHeader>
        <SubNav label="Track Record">
          <Link href="/track-record?show=mine">My Takes</Link>
          <Link href="/track-record?show=model">CourtTake AI</Link>
          <Link href="/leaderboard" aria-current="page">
            Leaderboard
          </Link>
        </SubNav>
      </SubHeader>
      <div className={`wrap ${styles.page}`}>
        <Suspense fallback={<h1>Leaderboard</h1>}>
          <Content searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/leaderboard">, "searchParams">) {
  const { view } = await searchParams;
  const fan = await currentFan();
  const board = accountsReady() ? await leaderboard(view === "slam" ? "slam" : "week", fan?.id) : undefined;
  if (!board)
    return (
      <>
        <h1>Leaderboard</h1>
        <p className={styles.when}>It opens with the first Daily Takes. Make your picks and you&apos;ll be on it.</p>
      </>
    );
  return (
    <div className={styles.columns}>
      <div className={styles.main}>
        <div className={styles.head}>
          <div>
            <h1>Leaderboard</h1>
            <p className={styles.when}>
              {board.period === "slam" ? `Every day of the ${board.slam} so far` : `${dayName(board.from, { day: "numeric", month: "long" })} to ${dayName(board.to, { day: "numeric", month: "long" })}`}
            </p>
          </div>
          {board.slam && (
            <nav aria-label="Leaderboard period" className={styles.periods}>
              <Link href="/leaderboard" aria-current={board.period === "week" ? "page" : undefined}>
                This week
              </Link>
              <Link href="/leaderboard?view=slam" aria-current={board.period === "slam" ? "page" : undefined}>
                {board.slam}
              </Link>
            </nav>
          )}
        </div>
        {board.top.length ? <Table label="Top fans" rows={board.top} model={board.around.length ? undefined : board.model} /> : <p>No results yet. The first fans appear once a Daily Takes match ends.</p>}
        {board.around.length > 0 && (
          <>
            <h2 className={styles.around}>Around you</h2>
            <Table label="Fans around you, and CourtTake AI" rows={board.around} model={board.model} />
          </>
        )}
        <p className={styles.note}>Only the Daily Takes count here, so every fan plays the same matches.</p>
      </div>
      <aside aria-label="Your place" className={styles.side}>
        <YourPlace board={board} member={Boolean(fan && !fan.guest)} listed={Boolean(fan?.onLeaderboard)} named={Boolean(fan?.fanName)} />
        {board.fans > 0 && board.model.of > 0 && (
          <section className={styles.fact}>
            <h3>Ahead of CourtTake AI</h3>
            <p>
              <span className="figures">{board.aheadOfModel}%</span>
              of fans have more points than CourtTake AI&apos;s {board.model.points.toLocaleString("en")}.
            </p>
          </section>
        )}
        <section className={styles.fact}>
          <h3>What a Hot Take is worth</h3>
          <p>
            <span className="figures">250</span>
            points for a right pick on a player CourtTake AI gives 20%. An 80% favourite pays 63.
          </p>
        </section>
      </aside>
    </div>
  );
}

function YourPlace({ board, member, listed, named }: { board: Leaderboard; member: boolean; listed: boolean; named: boolean }) {
  const { you } = board;
  const above = you && board.around.length ? board.around[board.around.findIndex((row) => row.you) - 1] : you && board.top[board.top.findIndex((row) => row.you) - 1];
  if (!you)
    return (
      <section className={panel.panel}>
        <h2>Your place</h2>
        <p>You have no results in this period yet. Your place shows once a match you picked ends.</p>
      </section>
    );
  return (
    <section className={panel.panel}>
      <h2 className={styles.place}>{listed ? "Your place" : "Your place if you join"}</h2>
      <Scoreline mine left={{ figure: you.rank.toLocaleString("en"), label: `of ${(board.fans + (listed ? 0 : 1)).toLocaleString("en")} fans` }} right={{ figure: you.points.toLocaleString("en"), label: plural(you.points, "point") }} />
      <p className={styles.go}>
        {!member ? (
          <PillLink onward href="/sign-in">Add a free account to join</PillLink>
        ) : !named ? (
          <PillLink onward href="/welcome">Pick a fan name to join</PillLink>
        ) : !listed ? (
          <PillLink onward href="/account">Show me on the leaderboard</PillLink>
        ) : above && above.points > you.points ? (
          `${(above.points - you.points).toLocaleString("en")} ${plural(above.points - you.points, "point")} behind ${above.fanName}`
        ) : (
          `${you.right} of ${you.of} picks right`
        )}
      </p>
    </section>
  );
}

function Table({ label, rows, model }: { label: string; rows: Row[]; model?: Leaderboard["model"] }) {
  return (
    <table className={styles.table} aria-label={label}>
      <thead>
        <tr>
          <th scope="col">Rank</th>
          <th scope="col">Fan</th>
          <th scope="col" className={styles.right}>
            Right picks
          </th>
          <th scope="col" className={styles.best}>
            Best call
          </th>
          <th scope="col" className={styles.right}>
            Points
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.fanName} className={row.you ? styles.you : undefined}>
            <td className={`figures ${styles.rank}`}>{row.rank}</td>
            <th scope="row">
              <span className={styles.fan}>
                <span className={styles.name}>{row.you ? "You" : row.fanName}</span>
                {row.you && <Ball size={16} />}
              </span>
            </th>
            <td className={styles.right}>
              {row.right}/{row.of}
            </td>
            <td className={styles.best}>
              {row.best && (
                <>
                  {row.best.picked} over {row.best.over}
                  <small>{row.best.points} points</small>
                </>
              )}
            </td>
            <td className={`figures ${styles.points} ${styles.right}`}>{row.points.toLocaleString("en")}</td>
          </tr>
        ))}
        {model && model.of > 0 && (
          <tr className={styles.model}>
            <td />
            <th scope="row">CourtTake AI</th>
            <td className={styles.right}>
              {model.right}/{model.of}
            </td>
            <td className={styles.best}>Always backs its favourite</td>
            <td className={`figures ${styles.points} ${styles.right}`}>{model.points.toLocaleString("en")}</td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
