import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SubHeader } from "@/components/SubHeader";
import styles from "@/components/Form.module.css";
import { ProfileForm } from "@/components/ProfileForm";
import { currentFan } from "@/lib/account/session";

export const metadata: Metadata = { title: "Pick your fan name", robots: { index: false } };

/** Every sign-in lands here. A fan who already has a name goes straight on. */
export default function Welcome() {
  return (
    <>
      <SubHeader><strong>Your account</strong></SubHeader>
      <div className={styles.page}>
        <h1>Pick your fan name</h1>
        <p className={styles.lead}>This is all other fans see. Your real name and email stay private.</p>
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
  if (fan.fanName) redirect("/track-record?show=mine");
  return <ProfileForm first />;
}
