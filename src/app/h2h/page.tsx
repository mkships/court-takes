import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { LocalTime } from "@/components/LocalTime";
import { PlayersTabs } from "@/components/PlayersTabs";
import { loadComing, loadRivalries, type Rivalries } from "@/lib/h2h/rivalries";
import { findPerson } from "@/lib/players/read";
import type { Tour } from "@/lib/types";
import { ComparePicker } from "./ComparePicker";
import styles from "./h2h.module.css";
import { Pairing } from "./Pairing";

export const metadata: Metadata = {
  title: "Head-to-head",
  description: "Any two ATP or WTA players since 1968: every meeting, where the wins came from and the win chance today.",
};

export default function HeadToHeadStart({ searchParams }: PageProps<"/h2h">) {
  return (
    <>
      <PlayersTabs />
      <div className={`wrap ${styles.page}`}>
        <h1>Compare two players</h1>
        <Suspense fallback={<ComparePicker />}>
          <Picker searchParams={searchParams} />
        </Suspense>
        <Suspense>
          <Coming />
        </Suspense>
        <Suspense>
          <Rivals />
        </Suspense>
      </div>
    </>
  );
}

async function Picker({ searchParams }: Pick<PageProps<"/h2h">, "searchParams">) {
  const { first } = await searchParams;
  const player = typeof first === "string" && process.env.DATABASE_URL ? await findPerson(first) : null;
  return <ComparePicker key={player?.id} first={player && { id: player.id, tour: player.tour, name: player.name }} />;
}

async function Coming() {
  await connection();
  const coming = await loadComing();
  if (!coming.length) return null;
  return (
    <section className={styles.block} aria-labelledby="coming">
      <h2 id="coming">Coming up</h2>
      <ul className={styles.columned}>
        {coming.map((m) => (
          <Pairing key={m.id} a={m.a} b={m.b} wins={m.winsA === undefined ? undefined : [m.winsA, m.winsB!]}>
            {m.winsA === 0 && m.winsB === 0 && <>First meeting<br /></>}
            <LocalTime iso={m.startsAt} show="day" />
          </Pairing>
        ))}
      </ul>
    </section>
  );
}

async function Rivals() {
  await connection();
  const rivalries = await loadRivalries();
  if (!rivalries) return <p className={styles.sum}>The biggest rivalries appear here once every past result is in.</p>;
  return (
    <>
      <Block id="now" title="Biggest rivalries now" about="Most meetings between players in today’s top 100." lists={rivalries.now} />
      <Block id="ever" title="Biggest rivalries ever" about="Most meetings since 1968." lists={rivalries.ever} />
    </>
  );
}

function Block({ id, title, about, lists }: { id: string; title: string; about: string; lists: Rivalries["now"] }) {
  const tours = (["ATP", "WTA"] as Tour[]).filter((t) => lists[t].length);
  if (!tours.length) return null;
  return (
    <section className={styles.block} aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <p className={styles.about}>{about}</p>
      <div className={styles.tours}>
        {tours.map((tour) => (
          <div key={tour}>
            <h3>{tour}</h3>
            <ul>
              {lists[tour].map(([a, b]) => (
                <Pairing key={a.id + b.id} a={a} b={b} wins={[a.won, b.won]}>{a.won + b.won} meetings</Pairing>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
