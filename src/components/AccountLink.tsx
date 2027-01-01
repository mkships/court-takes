import Link from "next/link";
import { accountsReady } from "@/lib/account/auth";
import { currentFan } from "@/lib/account/session";
import { Icon } from "./Icon";
import styles from "./AccountLink.module.css";

/** Also stands there until we know who is visiting, so the header doesn't change for the many without an account. */
export function SignIn() {
  if (!accountsReady()) return null;
  return (
    <Link href="/sign-in" className={styles.signIn}>
      Sign in
      <Icon name="arrow" size={16} />
    </Link>
  );
}

export async function AccountLink() {
  const fan = await currentFan();
  if (!accountsReady()) return null;
  if (!fan || fan.guest) return <SignIn />;
  const name = fan.fanName ?? "?";
  return (
    <Link href="/account" className={`figures ${styles.fan}`} aria-label={fan.fanName ? `Your account, ${fan.fanName}` : "Your account"}>
      {name[0].toUpperCase()}
    </Link>
  );
}
