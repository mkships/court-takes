import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import { PlayerSearch } from "@/components/PlayerSearch";
import { tourStandings } from "@/lib/players/read";
import type { Tour } from "@/lib/types";
import { PlayersTabs } from "@/components/PlayersTabs";
import styles from "./players.module.css";

export const metadata: Metadata = {
  title: "Players",
  description: "ATP and WTA players by our ratings, on every surface. Open anyone since 1968 for form, serve and return numbers and rivals.",
};

const TOURS: Tour[] = ["ATP", "WTA"];
const SHOWN = 20;

export default function Players() {
  return (
    <>
      <PlayersTabs />
      <div className={`wrap ${styles.page}`}>
        <h1>Players</h1>
        <div className={styles.find}>
          <PlayerSearch label="Find anyone since 1968" />
          <Link href="/h2h">Compare two players</Link>
        </div>
        <Suspense>
          <Standings />
        </Suspense>
      </div>
    </>
  );
}

async function Standings() {
  await connection();
  const lists = process.env.DATABASE_URL ? await Promise.all(TOURS.map(tourStandings)) : [];
  if (!lists.some((l) => l.length)) return <p className={styles.note}>The ratings are on their way.</p>;
  return (
    <>
      <div className={styles.tours}>
        {TOURS.map((tour, i) => (
          <section key={tour} aria-labelledby={tour}>
            <h2 id={tour}>{tour}</h2>
            <table className={styles.table}>
              <thead>
                <tr><th scope="col"><span className="srOnly">Place</span></th><th scope="col">Player</th><th scope="col">Rating</th><th scope="col">Hard</th><th scope="col">Clay</th><th scope="col">Grass</th></tr>
              </thead>
              <tbody>
                {lists[i]!.filter((p) => p.standings.overall.place).slice(0, SHOWN).map((p) => (
                  <tr key={p.id}>
                    <td>{p.standings.overall.place}</td>
                    <th scope="row"><Link href={`/player/${p.id}`} prefetch={false}><PlayerPhoto player={p} size={32} />{p.name}</Link></th>
                    <td>{Math.round(p.standings.overall.rating).toLocaleString("en")}</td>
                    <td>{p.standings.hard.place}</td>
                    <td>{p.standings.clay.place}</td>
                    <td>{p.standings.grass.place}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
      <p className={styles.note}>
        These are our own ratings, not the world rankings. Hard, clay and grass show a player’s place on that surface. Anyone with fewer than ten matches in the last 52 weeks is left out. ATP and WTA ratings are separate scales.
      </p>
    </>
  );
}
