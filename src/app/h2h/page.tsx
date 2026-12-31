import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PlayerSearch } from "@/components/PlayerSearch";
import { findPerson } from "@/lib/players/read";
import { PlayersTabs } from "@/components/PlayersTabs";
import styles from "./h2h.module.css";

export const metadata: Metadata = {
  title: "Head-to-head",
  description: "Any two ATP or WTA players since 1968: every meeting, where the wins came from and the win chance today.",
};

const CLASSICS = [
  { a: "atp-103819", b: "atp-104745", label: "Federer v Nadal" },
  { a: "atp-104925", b: "atp-104745", label: "Djokovic v Nadal" },
  { a: "atp-206173", b: "atp-207989", label: "Sinner v Alcaraz" },
  { a: "wta-200293", b: "wta-200259", label: "Navratilova v Evert" },
  { a: "wta-200033", b: "wta-200748", label: "Serena v Venus" },
  { a: "wta-216347", b: "wta-214981", label: "Świątek v Rybakina" },
];

export default function HeadToHeadStart({ searchParams }: PageProps<"/h2h">) {
  return (
    <>
      <PlayersTabs />
      <div className={`wrap ${styles.page}`}>
        <h1>Head-to-head</h1>
        <p className={styles.lead}>Any two players since 1968, from the same tour.</p>
        {process.env.DATABASE_URL ? (
          <div className={styles.start}>
            <Suspense fallback={<PlayerSearch label="First player" first />}>
              <Choose searchParams={searchParams} />
            </Suspense>
            <section aria-labelledby="classics">
              <h2 id="classics">Start with one of these</h2>
              <ul className={styles.classics}>
                {CLASSICS.map((c) => (
                  <li key={c.label}><Link href={`/h2h/${c.a}/${c.b}`}>{c.label}</Link></li>
                ))}
              </ul>
            </section>
          </div>
        ) : (
          <p className={styles.sum}>The results are on their way.</p>
        )}
      </div>
    </>
  );
}

async function Choose({ searchParams }: Pick<PageProps<"/h2h">, "searchParams">) {
  const { first } = await searchParams;
  const player = typeof first === "string" && process.env.DATABASE_URL ? await findPerson(first) : null;
  if (!player) return <PlayerSearch label="First player" first />;
  return (
    <div>
      <p className={styles.chosen}><strong>{player.name}</strong> <Link className={styles.link} href="/h2h">Change</Link></p>
      <PlayerSearch key={player.id} label="Against" tour={player.tour} against={player.id} />
    </div>
  );
}
