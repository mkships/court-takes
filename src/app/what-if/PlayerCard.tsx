import Image from "next/image";
import type { CSSProperties } from "react";
import { Flag } from "@/components/Flag";
import { initials } from "@/components/PlayerPhoto";
import faces from "@/data/faces.json";
import { splitName } from "@/lib/format";
import { photoOf } from "@/lib/photos";
import type { Pick } from "@/lib/what-if/matchup";
import styles from "./PlayerCard.module.css";

interface Face {
  /** The middle of the face, as a per cent of the photo's width. */
  x: number;
  /** Where the forehead begins and the chin ends, as a per cent of its height. */
  top: number;
  chin: number;
}

const faceOf = (id: string): Face => (faces as Record<string, Face>)[id] ?? { x: 50, top: 22, chin: 60 };

/** Small enough that no name breaks inside a word, and no name needs more than two lines. */
function sizeOf(name: string) {
  const word = Math.max(...name.split(/[ -]/).map((part) => part.length));
  return word > 12 ? "small" : word > 8 || name.length > 9 ? "medium" : undefined;
}

/** Who plays, and which version: the face, the name and the years in one piece. There is nothing to choose in it. */
export function PlayerCard({ pick: { player, era }, end }: { pick: Pick; end?: boolean }) {
  const [first, last] = splitName(player);
  const { x, top, chin } = faceOf(player.id);
  const [kind, years] = era.label.startsWith("Peak, ") ? ["Peak", era.label.slice(6)] : ["", era.label];
  return (
    <div className={styles.card} data-end={end || undefined}>
      <div className={styles.photo}>
        {photoOf(player.id) ? (
          <Image
            src={`/players/${player.id}-large.jpg`}
            width={600}
            height={480}
            sizes="360px"
            alt=""
            preload
            style={{ "--x": x / 100, "--top": top / 100, "--chin": chin / 100 } as CSSProperties}
          />
        ) : (
          <span aria-hidden="true">{initials(player.name)}</span>
        )}
      </div>
      <div className={styles.about}>
        <p>
          <span className={styles.first}>
            <Flag country={player.country} width={22} />
            {first}
          </span>{" "}
          <span className={styles.last} data-size={sizeOf(last)}>
            {last}
          </span>
          {player.country && <span className="srOnly">, {player.country}</span>}
        </p>
        <p className={styles.version}>
          <strong>
            {kind && <small>{kind} </small>}
            {years}
          </strong>
          <span>{era.record ? `${era.record.wins} wins, ${era.record.losses} ${era.record.losses === 1 ? "loss" : "losses"}` : "Playing today"}</span>
        </p>
      </div>
    </div>
  );
}
