import Image from "next/image";
import { CARD_SIZES } from "@/lib/share/card";
import { imagePath, sharePath } from "@/lib/share/code";
import button from "./Button.module.css";
import { ShareButton } from "./ShareButton";
import styles from "./ShareCardPreview.module.css";

/** The card, with a button to share its link and one to save the tall picture for posts and stories. */
export function ShareCardPreview({ day, code, title, label, alt }: { day: string; code: string; title: string; label: string; alt: string }) {
  return (
    <section aria-label={label}>
      <Image className={styles.card} src={imagePath(day, code, "wide")} alt={alt} {...CARD_SIZES.wide} unoptimized />
      <div className={styles.buttons}>
        <ShareButton path={sharePath(day, code)} title={title} className={button.main}>
          {label}
        </ShareButton>
        <a href={imagePath(day, code, "tall")} download={`courttakes-${day}.jpg`} className={button.quiet}>
          Save image
        </a>
      </div>
    </section>
  );
}
