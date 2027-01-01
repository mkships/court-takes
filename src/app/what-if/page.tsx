import type { Metadata } from "next";
import { Suspense } from "react";
import { SubHeader } from "@/components/SubHeader";
import { fromQuery, inSets, isPlayed, percentFor, playedFor, sideName, toQuery } from "@/lib/what-if/matchup";
import { factsFor } from "@/lib/what-if/facts";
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
  const [a, b] = [sideName(matchup, "a"), sideName(matchup, "b")];
  const title = `What if ${a} played ${b}?`;
  // A link to a match that is still to play gives nothing away.
  let description = `On ${matchup.surface}, over best of ${matchup.bestOf}. Call the winner, then see the match played.`;
  if (isPlayed(matchup)) {
    const { winner, sets } = playedFor(matchup);
    const chance = percentFor(matchup);
    const ours = chance === 50 ? "a coin flip" : chance > 50 ? `${a} ${chance}%` : `${b} ${100 - chance}%`;
    description = `This simulated match went to ${sideName(matchup, winner)} ${inSets(sets.length)}. CourtTake AI: ${ours}. What's yours?`;
  }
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
  if (matchup) {
    // The page works without them, so a failure here must not take it down.
    const facts = await factsFor(matchup.a.player.tour, matchup.a.player.id, matchup.b.player.id).catch(() => null);
    return <WhatIf start={matchup} tries={tries} asOf={asOf} startFacts={facts} />;
  }
  return <Waiting>The players are still warming up. Their ratings are on the way.</Waiting>;
}

function Waiting({ children }: { children?: string }) {
  return (
    <>
      <SubHeader>
        <span>Any two players, from any year</span>
      </SubHeader>
      <div className={`wrap ${styles.page}`}>
        <div className={styles.waiting}>
          <h1>What if they played?</h1>
          {children && <p className={styles.note}>{children}</p>}
        </div>
      </div>
    </>
  );
}
