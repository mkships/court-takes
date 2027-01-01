"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { CARD_SIZES } from "@/lib/share/card";
import { imagePath, sharePath } from "@/lib/share/code";
import button from "./Button.module.css";
import { Icon } from "./Icon";
import pill from "./Pill.module.css";
import { ShareButton } from "./ShareButton";
import styles from "./ShareDialog.module.css";

interface Card {
  day: string;
  code: string;
  title: string;
  /** What the button says, such as "Share my takes". */
  label: string;
  alt: string;
}

/** A button that opens the share card over the page. MK found the card "weird" lying in the page itself. */
export function ShareDialog({ className, ...card }: Card & { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon name="share" size={18} />
        {card.label}
      </button>
      {open && <CardDialog {...card} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Shows the tall card, because that is the picture "Save image" saves. */
function CardDialog({ day, code, title, label, alt, onClose }: Card & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog ref={dialog} className={styles.dialog} aria-label={label} onClose={onClose} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
      <div className={styles.inside}>
        <div className={styles.top}>
          <h2>{label}</h2>
          <button type="button" className={`${pill.pill} ${pill.small}`} onClick={() => dialog.current?.close()}>
            <Icon name="close" size={15} />
            Close
          </button>
        </div>
        <Image className={styles.card} src={imagePath(day, code, "tall")} alt={alt} {...CARD_SIZES.tall} loading="eager" unoptimized />
        <div className={styles.buttons}>
          <ShareButton path={sharePath(day, code)} title={title} className={button.main}>
            Share link
          </ShareButton>
          <a href={imagePath(day, code, "tall")} download={`courttakes-${day}.jpg`} className={button.quiet}>
            <Icon name="save" size={18} />
            Save image
          </a>
        </div>
      </div>
    </dialog>
  );
}
