import { photoOf, type Photo } from "@/lib/photos";
import styles from "./PhotoCredit.module.css";

/** Names the photographer and the licence under big photos: "Photos: Musetti and Macháč by Hameltion, CC BY-SA 4.0, cropped". */
export function PhotoCredit({ players }: { players: { id: string; short: string }[] }) {
  const groups: { photo: Photo; of: { short: string; source: string }[] }[] = [];
  for (const { id, short } of players) {
    const photo = photoOf(id);
    if (!photo) continue;
    const same = groups.find((g) => g.photo.photographer === photo.photographer && g.photo.license === photo.license);
    if (same) same.of.push({ short, source: photo.source });
    else groups.push({ photo, of: [{ short, source: photo.source }] });
  }
  if (!groups.length) return null;
  return (
    <p className={styles.credit}>
      {groups.length > 1 || groups[0].of.length > 1 ? "Photos: " : "Photo: "}
      {groups.map(({ photo, of }, g) => (
        <span key={photo.id}>
          {g > 0 && "; "}
          {of.map(({ short, source }, i) => (
            <span key={source}>
              {i > 0 && " and "}
              <a href={source}>{short}</a>
            </span>
          ))}{" "}
          by {photo.photographer}, <a href={photo.licenseUrl}>{photo.license}</a>, cropped
        </span>
      ))}
    </p>
  );
}
