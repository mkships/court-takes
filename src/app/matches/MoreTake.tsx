"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import button from "@/components/Button.module.css";
import { Icon } from "@/components/Icon";
import pill from "@/components/Pill.module.css";
import type { BoardRow } from "@/lib/matches/board";
import { chanceOf } from "@/lib/scoring";
import styles from "./MoreTake.module.css";

/**
 * On a phone a line keeps the one sentence, and the rest of what CourtTake AI wrote opens over the page, as MK asked.
 * Wider screens have room for all of it in the line, so the button isn't there.
 */
export function MoreTake({ row }: { row: BoardRow }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`${pill.pill} ${pill.small} ${styles.more}`} aria-haspopup="dialog" aria-label={`More from CourtTake AI on ${row.a.short} v ${row.b.short}`} onClick={() => setOpen(true)}>
        More
        <Icon name="down" size={15} />
      </button>
      {open && <Take row={row} onClose={() => setOpen(false)} />}
    </>
  );
}

function Take({ row, onClose }: { row: BoardRow; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const title = `${row.a.short} v ${row.b.short}`;

  return (
    <dialog ref={dialog} className={styles.dialog} aria-label={title} onClose={onClose} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
      <div className={styles.inside}>
        <div className={styles.top}>
          <h2>{title}</h2>
          <button type="button" className={`${pill.pill} ${pill.small}`} onClick={() => dialog.current?.close()}>
            <Icon name="close" size={15} />
            Close
          </button>
        </div>
        {row.chanceA !== null && (
          <p className={styles.chance}>
            CourtTake AI has it at {row.chanceA}–{chanceOf({ chanceA: row.chanceA }, "b")}.
          </p>
        )}
        <h3>CourtTake AI</h3>
        <p className={styles.line}>{row.why}</p>
        {row.more?.map((text) => <p key={text}>{text}</p>)}
        {row.preview && (
          <Link href={`/match/${row.id}`} className={`${button.main} ${styles.all}`}>
            Full preview
            <Icon name="arrow" size={18} />
          </Link>
        )}
      </div>
    </dialog>
  );
}
