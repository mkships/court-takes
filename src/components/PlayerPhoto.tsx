import Image from "next/image";
import { photoOf } from "@/lib/photos";
import styles from "./PlayerPhoto.module.css";

export const initials = (name: string) => {
  const words = name.split(" ");
  return (words[0][0] + (words.length > 1 ? words.at(-1)![0] : "")).toUpperCase();
};

/**
 * A player's face, or their initials while we have no photo. The name is always next to it, so it says nothing to
 * screen readers. A page that shows photos needs a link to /credits, which the footer has. A `className` sets the size
 * in CSS instead, and then `size` is the largest it gets. `eager` loads it with the page, for a photo that is hidden at
 * first or that a tap brings up.
 */
export function PlayerPhoto({ player, size = 48, className, eager }: { player: { id: string; name: string }; size?: number; className?: string; eager?: boolean }) {
  return (
    <span className={`${styles.small} ${className ?? ""}`} style={className ? undefined : { width: size, height: size, fontSize: size * 0.33 }} aria-hidden="true">
      {photoOf(player.id) ? <Image src={`/players/${player.id}-small.jpg`} alt="" width={size} height={size} loading={eager ? "eager" : undefined} /> : initials(player.name)}
    </span>
  );
}

/** Two big photos side by side, for one match that deserves it. Draws nothing when we have neither. */
export function PhotoPair({ players }: { players: [{ id: string; name: string }, { id: string; name: string }] }) {
  if (!players.some((p) => photoOf(p.id))) return null;
  return (
    <div className={styles.pair}>
      {players.map((p, i) => (
        <div key={i}>
          {photoOf(p.id) ? (
            <Image src={`/players/${p.id}-large.jpg`} alt={p.name} fill preload sizes="(max-width: 1080px) 50vw, 384px" />
          ) : (
            <span aria-hidden="true">{initials(p.name)}</span>
          )}
        </div>
      ))}
    </div>
  );
}
