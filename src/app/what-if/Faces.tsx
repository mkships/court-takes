import Image from "next/image";
import type { CSSProperties } from "react";
import { initials } from "@/components/PlayerPhoto";
import faces from "@/data/faces.json";
import { photoOf } from "@/lib/photos";
import styles from "./Faces.module.css";

interface Face {
  /** The middle of the face, as a per cent of the photo's width. */
  x: number;
  /** Where the forehead begins and the chin ends, as a per cent of its height. */
  top: number;
  chin: number;
}

const faceOf = (id: string): Face => (faces as Record<string, Face>)[id] ?? { x: 50, top: 22, chin: 60 };

/** The two players' faces, in wide low boxes. Draws nothing when we have neither photo. */
export function Faces({ players }: { players: { id: string; name: string }[] }) {
  if (!players.some((p) => photoOf(p.id))) return null;
  return (
    <div className={styles.pair}>
      {players.map((p, i) => {
        const { x, top, chin } = faceOf(p.id);
        const face = { "--x": x / 100, "--top": top / 100, "--chin": chin / 100 } as CSSProperties;
        // All three ask for the same file, so it is fetched once.
        const photo = { src: `/players/${p.id}-large.jpg`, width: 600, height: 480, sizes: "(max-width: 1080px) 60vw, 512px", style: face };
        return (
          <div key={i} className={styles.box}>
            {photoOf(p.id) ? (
              <>
                <Image {...photo} className={styles.beside} alt="" loading="eager" />
                <Image {...photo} className={styles.beside} alt="" loading="eager" />
                <Image {...photo} className={styles.face} alt={p.name} preload />
              </>
            ) : (
              <span className={styles.initials} aria-hidden="true">
                {initials(p.name)}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
