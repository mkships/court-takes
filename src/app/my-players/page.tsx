import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PlayersTabs } from "@/components/PlayersTabs";
import { accountsReady } from "@/lib/account/auth";
import { myFollows, topPlayers } from "@/lib/follows/server";
import { PlayerPicker } from "./PlayerPicker";
import { WhatsNext } from "./WhatsNext";
import styles from "./my-players.module.css";

export const metadata: Metadata = { title: "My players", description: "Follow your favourite ATP and WTA players and see their matches first.", robots: { index: false } };

export default function MyPlayers() {
  return (
    <>
      <PlayersTabs />
      <div className={`wrap ${styles.page}`}>
        <h1>Who do you follow?</h1>
        <Suspense>
          <Content />
        </Suspense>
      </div>
    </>
  );
}

async function Content() {
  await connection();
  if (!accountsReady()) return <p className={styles.lead}>Following opens soon.</p>;
  const [followed, wta, atp] = await Promise.all([myFollows(), topPlayers("WTA"), topPlayers("ATP")]);
  return (
    <>
      <p className={styles.lead}>Their matches come first on Matches, and Today tells you when they play. No account needed.</p>
      <Suspense>
        <WhatsNext followed={followed} />
      </Suspense>
      <PlayerPicker followed={followed} top={[...wta, ...atp]} />
    </>
  );
}
