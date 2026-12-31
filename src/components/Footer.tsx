import Link from "next/link";
import styles from "./Footer.module.css";

/** Credits every data source. Add a source here when a page starts to use it. */
export function Footer() {
  return (
    <footer className={`wrap ${styles.footer}`}>
      <p>
        CourtTakes is free, with no betting. Ratings and win chances are our own, worked out from{" "}
        <a href="https://github.com/JeffSackmann">Jeff Sackmann’s tennis datasets</a> (<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a>) and results from{" "}
        <a href="https://stats.tennismylife.org/tennis-match-database">TennisMyLife</a>. <Link href="/photo-credits">Photo credits</Link>
      </p>
    </footer>
  );
}
