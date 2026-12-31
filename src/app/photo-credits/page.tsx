import type { Metadata } from "next";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import { PHOTOS } from "@/lib/photos";
import styles from "./photo-credits.module.css";

export const metadata: Metadata = { title: "Photo credits", description: "Who took each player photo on CourtTakes, with its licence and a link to the original." };

export default function PhotoCredits() {
  const photos = PHOTOS.toSorted((x, y) => x.name.localeCompare(y.name, "en"));
  return (
    <div className={`wrap ${styles.page}`}>
      <h1>Photo credits</h1>
      <p className={styles.lead}>
        Every player photo comes from Wikimedia Commons. We cropped them and changed nothing else. Our cropped versions carry the same licence as the original.
      </p>
      <ul>
        {photos.map((photo) => (
          <li key={photo.id}>
            <PlayerPhoto player={photo} />
            <strong>{photo.name}</strong>
            <span>
              Photo by {photo.photographer}, <a href={photo.licenseUrl}>{photo.license}</a>
            </span>
            <a href={photo.source}>
              See the original<span className="srOnly"> of {photo.name}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
