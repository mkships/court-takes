import type { Metadata } from "next";
import { Suspense } from "react";
import { fromQuery, inSets, percentFor, playedFor, sideName, toQuery } from "@/lib/what-if/matchup";
import { loadMatchups } from "@/lib/what-if/players";
import { WhatIf } from "./WhatIf";
import styles from "./WhatIf.module.css";

type Props = PageProps<"/what-if">;

async function read(searchParams: Props["searchParams"]) {
  const query = await searchParams;
  const { tries, find, asOf } = await loadMatchups(String(query.a ?? ""), String(query.b ?? ""));
  return { tries, asOf, matchup: tries.length ? fromQuery(query, find, tries[0]) : undefined };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { matchup } = await read(searchParams);
  if (!matchup) return { title: "What If" };
  const { winner, sets } = playedFor(matchup);
  const [a, b] = [sideName(matchup, "a"), sideName(matchup, "b")];
  const title = `What if ${a} played ${b}?`;
  const chance = percentFor(matchup);
  const favourite = chance >= 50 ? `${a} ${chance}%` : `${b} ${100 - chance}%`;
  const description = `This simulated match went to ${sideName(matchup, winner)} ${inSets(sets.length)}. The Model's Take: ${favourite}. What's yours?`;
  const image = { url: `/what-if/ticket?${toQuery(matchup)}`, width: 1200, height: 630, alt: `A match ticket for ${a} v ${b}` };
  return {
    title,
    description,
    alternates: { canonical: "/what-if" },
    openGraph: { title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default function Page({ searchParams }: Props) {
  return (
    <Suspense fallback={<Waiting />}>
      <Loaded searchParams={searchParams} />
    </Suspense>
  );
}

async function Loaded({ searchParams }: Pick<Props, "searchParams">) {
  const { tries, matchup, asOf } = await read(searchParams);
  if (matchup) return <WhatIf start={matchup} tries={tries} asOf={asOf} />;
  return (
    <div className="wrap" style={{ paddingBlock: 32 }}>
      <h1>What if they played?</h1>
      <p style={{ marginTop: 8, color: "var(--muted)" }}>The players are still warming up. Their ratings are on the way.</p>
    </div>
  );
}

function Waiting() {
  return (
    <>
      <div className={styles.try}>
        <div className={`wrap ${styles.tryRow}`}>
          <strong>Try one</strong>
        </div>
      </div>
      <div className={`wrap ${styles.page}`}>
        <div className={styles.waiting}>
          <h1>What if they played?</h1>
        </div>
      </div>
    </>
  );
}
