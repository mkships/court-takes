import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import panel from "@/components/CourtPanel.module.css";
import { SubHeader } from "@/components/SubHeader";
import styles from "@/components/Form.module.css";
import { Scoreline } from "@/components/Scoreline";
import { signInOptions } from "@/lib/account/auth";
import { currentFan } from "@/lib/account/session";
import { place, plural } from "@/lib/format";
import { leaderboard } from "@/lib/leaderboard/board";
import { streakOf } from "@/lib/takes/server";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

const PROBLEMS: Record<string, string> = {
  link: "That link was already used or is too old. Ask for a new one below.",
  google: "Google sign-in didn't finish. Try again, or use your email.",
};

export default function SignIn({ searchParams }: PageProps<"/sign-in">) {
  return (
    <>
      <SubHeader><span>You can pick without an account</span></SubHeader>
      <div className={styles.page}>
        <Suspense>
          <Content searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/sign-in">, "searchParams">) {
  const { problem } = await searchParams;
  const fan = await currentFan();
  if (fan && !fan.guest) redirect("/account");
  const options = signInOptions();
  const [streak, board] = fan ? await Promise.all([streakOf(fan.id), leaderboard("week", fan.id)]) : [undefined, undefined];
  return (
    <>
      <h1>{streak && streak.current > 1 ? `Keep your ${streak.current}-day streak` : fan ? "Keep your takes" : "Join the leaderboard"}</h1>
      <p className={styles.lead}>
        {fan
          ? "Your picks are tied to this browser. Add a free account and they follow you everywhere."
          : "Pick without an account for as long as you like. A free one keeps your streak on every device and puts you on the leaderboard."}
      </p>
      {typeof problem === "string" && PROBLEMS[problem] && (
        <p role="alert" className={styles.problem}>
          {PROBLEMS[problem]}
        </p>
      )}
      {board?.you && (
        <section aria-label="Your week so far" className={panel.panel} style={{ marginBottom: 20 }}>
          <Scoreline
            mine
            left={{ figure: board.you.points.toLocaleString("en"), label: `${plural(board.you.points, "point")} this week` }}
            right={{ figure: place(board.you.rank), label: "your place if you join now" }}
          />
        </section>
      )}
      {options.google || options.email ? (
        <SignInForm {...options} />
      ) : (
        <p>Accounts open soon. Until then, your picks stay in this browser.</p>
      )}
      <Link href="/" className={styles.link} style={{ display: "inline-block" }}>
        Not now, keep picking
      </Link>
    </>
  );
}
