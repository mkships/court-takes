import type { Person } from "@/lib/players/read";
import { PlayersTabs } from "./PlayersTabs";
import styles from "./ResultsComing.module.css";

/** For players we know whose past results are not all in yet. */
export function ResultsComing({ people }: { people: Person[] }) {
  return (
    <>
      <PlayersTabs />
      <div className={`wrap ${styles.page}`}>
        <h1>{people.map((p) => p.name).join(" v ")}</h1>
        <p>We are still loading every match since 1968. This page opens once they are all in.</p>
      </div>
    </>
  );
}
