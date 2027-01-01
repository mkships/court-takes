import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PillLink } from "@/components/Pill";
import { Flag } from "@/components/Flag";
import { PlayerSearch } from "@/components/PlayerSearch";
import { PlayersTabs } from "@/components/PlayersTabs";
import { dayName } from "@/lib/format";
import { loadLists, type Listed } from "@/lib/rankings/lists";
import type { Tour } from "@/lib/types";
import styles from "./players.module.css";

const TOP = 10;

/** One tour's two lists side by side: the official ranking and our Elo. */
export function RankingsPage({ tour }: { tour: Tour }) {
  return (
    <>
      <PlayersTabs tours={{ now: tour, href: (t) => (t === "ATP" ? "/players" : "/players/wta") }} />
      <div className={`wrap ${styles.page}`}>
        <Suspense fallback={<Head tour={tour} />}>
          <Lists tour={tour} />
        </Suspense>
      </div>
    </>
  );
}

function Head({ tour, talk = [] }: { tour: Tour; talk?: string[] }) {
  return (
    <div className={styles.head}>
      <div>
        <h1>{tour} rankings</h1>
        <p className={styles.talk}>{talk.join(" ")}</p>
      </div>
      <PlayerSearch label="Find a player" />
    </div>
  );
}

async function Lists({ tour }: { tour: Tour }) {
  await connection();
  const { official, asOf, elo, talk } = await loadLists(tour);
  const path = `/players/${tour.toLowerCase()}`;
  return (
    <>
      <Head tour={tour} talk={talk} />
      <div className={styles.lists}>
        <section aria-labelledby="official">
          <h2 id="official">Official ranking</h2>
          <p className={styles.about}>{asOf ? `Points won in the last 52 weeks. List of ${dayName(asOf, { day: "numeric", month: "long" })}.` : "The new list is on its way."}</p>
          {official.length > 0 && (
            <>
              <TopTen unit="Points" rows={official.slice(0, TOP).map((p) => ({ ...p, figure: p.points }))} />
              <PillLink onward className={styles.all} href={`${path}/ranking`}>See the top 100</PillLink>
            </>
          )}
        </section>
        <section aria-labelledby="elo">
          <h2 id="elo">Our Elo</h2>
          <p className={styles.about}>{elo.length ? "How strong they are now, from who they beat." : "The list is on its way."}</p>
          {elo.length > 0 && (
            <>
              <TopTen unit="Elo" rows={elo.slice(0, TOP).map((p) => ({ ...p, figure: p.rating }))} />
              <PillLink onward className={styles.all} href={`${path}/elo`}>See the top 100, with every surface</PillLink>
            </>
          )}
        </section>
      </div>
    </>
  );
}

function TopTen({ rows, unit }: { rows: (Listed & { position: number; figure: number })[]; unit: string }) {
  return (
    <table className={styles.table}>
      <thead>
        <tr><th scope="col"><span className="srOnly">Place</span></th><th scope="col">Player</th><th scope="col">{unit}</th></tr>
      </thead>
      <tbody>
        {rows.map((p) => (
          <tr key={p.position}>
            <td>{p.position}</td>
            <th scope="row"><Name player={p} /></th>
            <td data-main>{p.figure.toLocaleString("en")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Name({ player: { id, name, country } }: { player: Listed }) {
  const inside = <><Flag country={country ?? undefined} width={24} /><span>{name}</span></>;
  return id ? <Link className={styles.name} href={`/player/${id}`} prefetch={false}>{inside}</Link> : <span className={styles.name}>{inside}</span>;
}
