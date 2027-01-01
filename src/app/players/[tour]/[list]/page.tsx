import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PillLink } from "@/components/Pill";
import { PlayersTabs } from "@/components/PlayersTabs";
import { dayName } from "@/lib/format";
import { loadLists, type EloRow, type OfficialRow } from "@/lib/rankings/lists";
import type { Tour } from "@/lib/types";
import { Name } from "../../RankingsPage";
import styles from "../../players.module.css";

// The four full lists are looked up when asked for, so there is nothing to show ahead of time.
export const instant = false;

type Props = PageProps<"/players/[tour]/[list]">;

const TOURS: Record<string, Tour> = { atp: "ATP", wta: "WTA" };

interface Which {
  tour: Tour;
  list: "ranking" | "elo";
}

async function read(params: Props["params"]): Promise<Which | null> {
  const { tour, list } = await params;
  return TOURS[tour] && (list === "ranking" || list === "elo") ? { tour: TOURS[tour], list } : null;
}

const titleOf = ({ tour, list }: Which) => (list === "elo" ? `${tour} Elo list` : `${tour} ranking`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const which = await read(params);
  if (!which) return {};
  return {
    title: titleOf(which),
    description: which.list === "elo" ? `The top 100 on the ${which.tour} tour by our Elo ratings, with every player's place on hard courts, clay and grass.` : `The official ${which.tour} top 100 with points, and where our Elo puts each player.`,
  };
}

export default async function FullList({ params }: Props) {
  const which = await read(params);
  if (!which) notFound();
  const { tour, list } = which;
  const { official, asOf, elo } = await loadLists(tour);
  const rows = list === "elo" ? elo : official;
  return (
    <>
      <PlayersTabs tours={{ now: tour, href: (t) => `/players/${t.toLowerCase()}/${list}` }} />
      <div className={`wrap ${styles.page} ${styles.full}`}>
        <h1>{titleOf(which)}</h1>
        <p className={styles.talk}>
          {!rows.length
            ? "The list is on its way."
            : list === "elo"
              ? "A win over a stronger player counts for more, whatever the round. On hard, clay and grass you see each player’s place."
              : `Points won in the last 52 weeks. List of ${dayName(asOf!, { day: "numeric", month: "long", year: "numeric" })}.`}
        </p>
        <p className={styles.other}>
          <PillLink href={tour === "ATP" ? "/players" : "/players/wta"}>Both top tens</PillLink>
          <PillLink href={`/players/${tour.toLowerCase()}/${list === "elo" ? "ranking" : "elo"}`}>{list === "elo" ? "Official ranking" : "Our Elo"}</PillLink>
        </p>
        {rows.length > 0 && (list === "elo" ? <Elo rows={elo} /> : <Official rows={official} />)}
        {list === "elo" && rows.length > 0 && <p className={styles.note}>Players with fewer than ten matches in the last 52 weeks are left out. ATP and WTA numbers are separate scales, so they don’t compare.</p>}
      </div>
    </>
  );
}

function Official({ rows }: { rows: OfficialRow[] }) {
  const moved = rows.some((p) => p.before);
  return (
    <table className={styles.table}>
      <thead>
        <tr><th scope="col"><span className="srOnly">Place</span></th><th scope="col">Player</th>{moved && <th scope="col">Moved</th>}<th scope="col">Points</th><th scope="col">Our Elo</th></tr>
      </thead>
      <tbody>
        {rows.map((p) => (
          <tr key={p.position}>
            <td>{p.position}</td>
            <th scope="row"><Name player={p} /></th>
            {moved && <td>{moveOf(p)}</td>}
            <td data-main>{p.points.toLocaleString("en")}</td>
            <td>{p.elo ?? "–"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const moveOf = ({ before, position }: OfficialRow) => (!before ? "New" : before === position ? "–" : before > position ? `Up ${before - position}` : `Down ${position - before}`);

function Elo({ rows }: { rows: EloRow[] }) {
  return (
    <table className={styles.table}>
      <thead>
        <tr><th scope="col"><span className="srOnly">Place</span></th><th scope="col">Player</th><th scope="col">Elo</th><th scope="col">Hard</th><th scope="col">Clay</th><th scope="col">Grass</th><th scope="col" data-wide>Ranking</th></tr>
      </thead>
      <tbody>
        {rows.map((p) => (
          <tr key={p.position}>
            <td>{p.position}</td>
            <th scope="row"><Name player={p} /></th>
            <td data-main>{p.rating.toLocaleString("en")}</td>
            <td>{p.surfaces.hard}</td>
            <td>{p.surfaces.clay}</td>
            <td>{p.surfaces.grass}</td>
            <td data-wide>{p.rank ?? "–"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
