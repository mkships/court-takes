"use client";

import { useState } from "react";
import button from "@/components/Button.module.css";
import { Icon } from "@/components/Icon";
import pill from "@/components/Pill.module.css";
import styles from "@/components/Form.module.css";
import { deleteAccount } from "@/lib/account/actions";

export function DeleteAccount() {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button type="button" className={pill.pill} style={{ marginTop: 20 }} onClick={() => setAsking(true)}>
        <Icon name="bin" size={16} />
        Delete my account
      </button>
    );
  return (
    <section aria-label="Delete my account" style={{ marginTop: 24 }}>
      <h2>Delete your account?</h2>
      <p className={styles.lead}>Your picks, streak, players and fan name are deleted for good. This can&apos;t be undone.</p>
      <div className={styles.choice}>
        <form action={deleteAccount}>
          <button type="submit" className={button.quiet}>
            <Icon name="bin" size={18} />
            Delete everything
          </button>
        </form>
        <button type="button" className={button.main} onClick={() => setAsking(false)}>
          Keep my account
        </button>
      </div>
    </section>
  );
}
