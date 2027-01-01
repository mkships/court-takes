import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import button from "@/components/Button.module.css";
import { Icon } from "@/components/Icon";
import { SubHeader } from "@/components/SubHeader";
import styles from "@/components/Form.module.css";
import { confirmLink } from "@/lib/account/actions";

// The token is in the address, so it must not be passed on to another site.
export const metadata: Metadata = { title: "Sign in", robots: { index: false }, referrer: "no-referrer" };

export default function Confirm({ searchParams }: PageProps<"/sign-in/confirm">) {
  return (
    <>
      <SubHeader><strong>Your account</strong></SubHeader>
      <div className={styles.page}>
        <h1>Welcome to CourtTakes</h1>
        <p className={styles.lead}>One tap and you&apos;re signed in.</p>
        <Suspense>
          <ConfirmForm searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function ConfirmForm({ searchParams }: Pick<PageProps<"/sign-in/confirm">, "searchParams">) {
  const { token, guest } = await searchParams;
  if (typeof token !== "string") redirect("/sign-in?problem=link");
  return (
    <form action={confirmLink}>
      <input type="hidden" name="token" value={token} />
      {typeof guest === "string" && <input type="hidden" name="guest" value={guest} />}
      <button type="submit" className={button.main}>
        Sign in
        <Icon name="arrow" size={18} />
      </button>
    </form>
  );
}
