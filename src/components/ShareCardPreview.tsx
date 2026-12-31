import Image from "next/image";
import { CARD_SIZES } from "@/lib/share/card";
import { imagePath, sharePath } from "@/lib/share/code";
import styles from "./ShareCardPreview.module.css";
import { ShareButton } from "./ShareButton";

/** The card, with a button to share its link and one to save the tall picture for posts and stories. */
export function ShareCardPreview({ day, code, title, label, alt }: { day: string; code: string; title: string; label: string; alt: string }) {
  return (
    <section aria-label={label} className={styles.share}>
      <Image className={styles.card} src={imagePath(day, code, "wide")} alt={alt} {...CARD_SIZES.wide} unoptimized />
      <div className={styles.buttons}>
        <ShareButton path={sharePath(day, code)} title={title} className={styles.main}>
          {label}
        </ShareButton>
        <a href={imagePath(day, code, "tall")} download={`courttakes-${day}.png`} className={styles.save}>
          Save image
        </a>
      </div>
    </section>
  );
}
