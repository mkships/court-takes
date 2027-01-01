import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import button from "@/components/Button.module.css";
import { Icon } from "@/components/Icon";
import { SubHeader } from "@/components/SubHeader";
import styles from "@/components/Form.module.css";
import { ProfileForm } from "@/components/ProfileForm";
import { signOut } from "@/lib/account/actions";
import { currentFan } from "@/lib/account/session";
import { DeleteAccount } from "./DeleteAccount";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default function Account() {
  return (
    <>
      <SubHeader><strong>Your account</strong></SubHeader>
      <div className={styles.page}>
        <h1>Your account</h1>
        <Suspense>
          <Content />
        </Suspense>
      </div>
    </>
  );
}

async function Content() {
  const fan = await currentFan();
  if (!fan || fan.guest) redirect("/sign-in");
  return (
    <>
      <p className={styles.lead}>Signed in as {fan.email}. Only you can see this address.</p>
      <ProfileForm fanName={fan.fanName} onLeaderboard={fan.fanName ? fan.onLeaderboard : true} />
      <form action={signOut} style={{ marginTop: 12 }}>
        <button type="submit" className={button.quiet}>
          <Icon name="leave" size={18} />
          Sign out
        </button>
      </form>
      <DeleteAccount />
    </>
  );
}
