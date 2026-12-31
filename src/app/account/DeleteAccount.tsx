"use client";

import { useState } from "react";
import styles from "@/components/Form.module.css";
import { deleteAccount } from "@/lib/account/actions";

export function DeleteAccount() {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button type="button" className={styles.link} style={{ marginTop: 20 }} onClick={() => setAsking(true)}>
        Delete my account
      </button>
    );
  return (
    <section aria-label="Delete my account" style={{ marginTop: 24 }}>
      <h2>Delete your account?</h2>
      <p className={styles.lead}>Your picks, streak, players and fan name are deleted for good. This can&apos;t be undone.</p>
      <div className={styles.stack}>
        <form action={deleteAccount}>
          <button type="submit" className={styles.other}>
            Delete everything
          </button>
        </form>
        <button type="button" className={styles.main} onClick={() => setAsking(false)}>
          Keep my account
        </button>
      </div>
    </section>
  );
}
