import type { Metadata } from "next";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import { PHOTOS } from "@/lib/photos";
import { SubHeader } from "@/components/SubHeader";
import styles from "./credits.module.css";

export const metadata: Metadata = { title: "Credits", description: "Who shares the match data and player photos that CourtTakes uses, with their licences and links to the originals." };

/** Everyone whose work the site uses. The licences ask for each name, licence, link and what we changed, so keep all four. */
export default function Credits() {
  const photos = PHOTOS.toSorted((x, y) => x.name.localeCompare(y.name, "en"));
  return (
    <>
      <SubHeader><span>Match data, flags and player photos</span></SubHeader>
      <div className={`wrap ${styles.page}`}>
        <h1>Credits</h1>
        <p className={styles.lead}>CourtTakes only exists because these people share their work. Thank you.</p>

        <h2>Match data</h2>
        <ul className={styles.data}>
          <li>
            <strong>
              <a href="https://github.com/JeffSackmann">Jeff Sackmann’s tennis datasets</a>
            </strong>
            <span>
              Players, rankings and past results up to the 2026 French Open, from a <a href="https://github.com/Aneeshers/tennis-sackmann-archive">public copy</a>, under{" "}
              <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a>.
            </span>
          </li>
          <li>
            <strong>
              <a href="https://stats.tennismylife.org/tennis-match-database">TennisMyLife</a>
            </strong>
            <span>Results since then.</span>
          </li>
          <li>
            <strong>
              <a href="https://tennis-api.com">Tennis API</a>
            </strong>
            <span>The schedule and the latest scores.</span>
          </li>
          <li>
            <strong>
              <a href="https://tenisscore.com">TenisScore</a>
            </strong>
            <span>
              A backup for scores the Tennis API is late with. TenisScore gets them from <a href="https://api-tennis.com">api-tennis.com</a>.
            </span>
          </li>
          <li>
            <strong>CourtTakes</strong>
            <span>The ratings and win chances are our own. We worked them out from both sources and share them under CC BY-NC-SA 4.0 too.</span>
          </li>
        </ul>

        <h2 id="courttake-ai">How CourtTake AI works</h2>
        <p className={styles.lead}>
          CourtTake AI is the rival you pick against. Its win chances come from our own ratings, which are built from every tour match since 1968, and a prediction is never
          changed once it is made. Its match previews are written by AI from those same numbers, and checked against them before they go on a page.
        </p>

        <h2>Flags</h2>
        <p className={styles.lead}>
          The flags come from <a href="https://github.com/lipis/flag-icons">flag-icons</a> by Panayiotis Lipiridis, under the MIT licence.
        </p>

        <h2>Player photos</h2>
        <p className={styles.lead}>
          Every photo comes from Wikimedia Commons. We cropped them and changed nothing else. Where a licence is share-alike, our cropped version carries it too.
        </p>
        <ul className={styles.photos}>
          {photos.map((photo) => (
            <li key={photo.id}>
              <PlayerPhoto player={photo} />
              <strong>{photo.name}</strong>
              <span>
                Photo by {photo.photographer}, <a href={photo.licenseUrl}>{photo.license}</a>. <a href={photo.source} aria-label={`Original photo of ${photo.name}`}>Original</a>.
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
