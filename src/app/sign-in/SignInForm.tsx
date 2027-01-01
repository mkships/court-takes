"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import pill from "@/components/Pill.module.css";
import styles from "@/components/Form.module.css";

/** Better Auth's own addresses are used here, not an action, because they come with a request limit. */
async function ask(path: string, body: object): Promise<{ url?: string } | { problem: string }> {
  try {
    const response = await fetch(`/api/auth${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (response.ok) return await response.json();
    return { problem: response.status === 429 ? "Too many tries. Wait a minute, then try again." : "That didn't work. Check the address and try again." };
  } catch {
    return { problem: "You seem to be offline. Try again in a moment." };
  }
}

export function SignInForm({ google, email }: { google: boolean; email: boolean }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();

  async function run(path: string, body: object, done: (answer: { url?: string }) => void) {
    setBusy(true);
    setProblem(undefined);
    const answer = await ask(path, body);
    setBusy(false);
    if ("problem" in answer) setProblem(answer.problem);
    else done(answer);
  }

  if (sentTo)
    return (
      <div role="status">
        <h2>Check your email</h2>
        <p className={styles.lead}>
          We sent a sign-in link to <strong>{sentTo}</strong>. It works once, for the next 15 minutes. Your picks are saved, even if you open it in another browser.
        </p>
        <p className={styles.note}>Nothing after a minute? Look in spam.</p>
        <button type="button" className={pill.pill} style={{ marginTop: 14 }} onClick={() => setSentTo(undefined)}>
          <Icon name="again" size={16} />
          Send it again or change the address
        </button>
      </div>
    );

  return (
    <div className={styles.stack}>
      {problem && (
        <p role="alert" className={styles.problem} style={{ margin: 0 }}>
          {problem}
        </p>
      )}
      {google && (
        <button
          type="button"
          className={styles.other}
          disabled={busy}
          onClick={() => run("/sign-in/social", { provider: "google", callbackURL: "/welcome", errorCallbackURL: "/sign-in?problem=google" }, ({ url }) => url && window.location.assign(url))}
        >
          <GoogleMark />
          Continue with Google
        </button>
      )}
      {email && (
        <form
          className={styles.stack}
          onSubmit={(event) => {
            event.preventDefault();
            const address = String(new FormData(event.currentTarget).get("email")).trim();
            void run("/sign-in/magic-link", { email: address }, () => setSentTo(address));
          }}
        >
          <div>
            <label className={styles.label} htmlFor="email">
              {google ? "Or use your email" : "Your email"}
            </label>
            <input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" className={styles.input} />
          </div>
          <button type="submit" className={styles.main} disabled={busy}>
            <Icon name="mail" />
            {busy ? "Sending" : "Email me a sign-in link"}
          </button>
        </form>
      )}
      <p className={styles.note} style={{ margin: 0 }}>
        No password to remember. We use your email only to sign you in.
      </p>
    </div>
  );
}

/** Google's sign-in rules ask for its mark in these four colours. */
function GoogleMark() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
