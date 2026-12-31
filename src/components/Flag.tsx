import { FLAGS } from "@/lib/flags";
import styles from "./Flag.module.css";

/**
 * A player's flag. It stays plain for players who compete as neutrals, and where we have no flag.
 * Write the country in words nearby, because this says nothing to screen readers.
 */
export function Flag({ country, width = 20 }: { country?: string; width?: number }) {
  const size = { width, height: Math.round(width * 0.75) };
  if (!country || !FLAGS.has(country)) return <span className={styles.flag} style={size} />;
  // eslint-disable-next-line @next/next/no-img-element -- the files are under 2 KB, so there is nothing to optimise
  return <img className={styles.flag} src={`/flags/${country}.webp`} alt="" {...size} style={size} />;
}
