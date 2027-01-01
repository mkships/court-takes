"use client";

import { useActionState, useState } from "react";
import button from "./Button.module.css";
import { Icon } from "./Icon";
import { updateProfile, type ProfileState } from "@/lib/account/actions";
import { FAN_NAME_RULE, fanNameProblem } from "@/lib/account/fan-name";
import styles from "./Form.module.css";

export function ProfileForm({ fanName = "", onLeaderboard = true, first = false }: { fanName?: string; onLeaderboard?: boolean; first?: boolean }) {
  const [state, submit, busy] = useActionState<ProfileState, FormData>(updateProfile, {});
  const [name, setName] = useState(fanName);
  const [listed, setListed] = useState(onLeaderboard);
  const problem = name && fanNameProblem(name);
  return (
    <form action={submit}>
      {state.problem && (
        <p role="alert" className={styles.problem}>
          {state.problem}
        </p>
      )}
      <label className={styles.label} htmlFor="fanName">
        Fan name
      </label>
      <input
        id="fanName"
        name="fanName"
        required
        minLength={3}
        maxLength={20}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        className={styles.input}
        value={name}
        onChange={(event) => setName(event.target.value)}
        aria-describedby="fanNameRule"
      />
      <p id="fanNameRule" className={styles.note}>
        {problem || (first ? `${FAN_NAME_RULE} You can change it later.` : FAN_NAME_RULE)}
      </p>
      <label className={styles.check}>
        <input type="checkbox" name="onLeaderboard" checked={listed} onChange={(event) => setListed(event.target.checked)} />
        Show me on the leaderboard
      </label>
      {first && <input type="hidden" name="next" value="leaderboard" />}
      <button type="submit" className={button.main} disabled={busy}>
        {busy ? "Saving" : first ? "Save and see the leaderboard" : "Save"}
        {first && <Icon name="arrow" size={18} />}
      </button>
      <p role="status" className={styles.note}>
        {state.saved && !busy ? "Saved." : ""}
      </p>
    </form>
  );
}
