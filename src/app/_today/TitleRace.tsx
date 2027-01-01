import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Trophy } from "@/components/Trophy";
import { SLAMS } from "@/lib/what-if/why";
import styles from "./today.module.css";

/** The way from the day's matches to the whole tournament: one block, with the two cups when it is a slam. */
export function TitleRace({ titles }: { titles: { key: string; name: string } }) {
  const slam = SLAMS.find((s) => titles.name.toLowerCase().startsWith(s.toLowerCase()));
  return (
    <Link href={`/title-chances?event=${encodeURIComponent(titles.key)}`} className={styles.race}>
      {slam && (
        <span className={styles.cups}>
          <Trophy slam={slam} tour="ATP" size={28} />
          <Trophy slam={slam} tour="WTA" size={28} />
        </span>
      )}
      <span>
        <small>Title chances</small>
        <b>
          Who wins {/Open|Cup|Finals|Olympics|Garros/.test(titles.name) && !/^Roland/.test(titles.name) ? "the " : ""}
          {titles.name}?
        </b>
      </span>
      <Icon name="next" size={18} />
    </Link>
  );
}
