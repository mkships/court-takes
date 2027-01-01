"use client";

import { useState, useTransition } from "react";
import button from "@/components/Button.module.css";
import { Icon } from "@/components/Icon";
import { setFollow } from "@/lib/follows/actions";
import styles from "./player.module.css";

export function FollowButton({ id, name, following }: { id: string; name: string; following: boolean }) {
  const [on, setOn] = useState(following);
  const [failed, setFailed] = useState(false);
  const [saving, startSaving] = useTransition();

  const toggle = () =>
    startSaving(async () => {
      const next = !on;
      setFailed(false);
      setOn(next);
      if (await setFollow(id, next).catch(() => false)) return;
      setOn(!next);
      setFailed(true);
    });

  return (
    <>
      <button type="button" className={on ? button.quiet : button.main} aria-pressed={on} aria-label={`Follow ${name}`} disabled={saving} onClick={toggle}>
        <Icon name={on ? "tick" : "add"} size={18} />
        {on ? "Following" : "Follow"}
      </button>
      <span role="status" className={styles.failed}>{failed && "That wasn’t saved. Try again."}</span>
    </>
  );
}
