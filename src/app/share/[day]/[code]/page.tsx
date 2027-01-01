import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Icon } from "@/components/Icon";
import button from "@/components/Button.module.css";
import { isDay } from "@/lib/recap/day";
import { CARD_SIZES } from "@/lib/share/card";
import { imagePath } from "@/lib/share/code";
import { cardText, cardTitle } from "@/lib/share/data";
import { loadCard } from "@/lib/share/load";
import { DayTabs } from "@/components/DayTabs";
import styles from "./share.module.css";

type Props = PageProps<"/share/[day]/[code]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { day, code } = await params;
  const found = await loadCard(day, code);
  // The link belongs to one fan, so it stays out of search results.
  const robots = { index: false };
  if (!found) return { title: "Shared takes", robots };
  const title = cardTitle(found.card);
  const description = cardText(found.card);
  const image = { url: imagePath(day, code, "wide"), ...CARD_SIZES.wide, alt: `${title}. ${description}` };
  return { title, description, robots, openGraph: { title, description, images: [image] }, twitter: { card: "summary_large_image", title, description, images: [image] } };
}

export default function SharePage({ params }: Props) {
  return (
    <>
      <DayTabs />
      <div className={`wrap ${styles.page}`}>
        <Suspense fallback={<p className={styles.text}>Loading…</p>}>
          <Shared params={params} />
        </Suspense>
      </div>
    </>
  );
}

const HEADINGS = { picks: "Think you know better?", result: "Think you’d beat that?", upset: "Did you see it coming?", draw: "Think you know better?" };

async function Shared({ params }: Pick<Props, "params">) {
  await connection();
  const { day, code } = await params;
  const found = await loadCard(day, code);
  if (!found)
    return (
      <>
        <h1>This link has no takes in it</h1>
        <p className={styles.text}>It may have been cut short when it was copied.</p>
        <Link href="/" className={button.main}>
          See today’s matches
          <Icon name="arrow" size={18} />
        </Link>
      </>
    );
  const { card, final } = found;
  return (
    <>
      <h1>{HEADINGS[card.kind]}</h1>
      <Image className={styles.card} src={imagePath(day, code, "wide")} alt={`${cardTitle(card)}. ${cardText(card)}`} {...CARD_SIZES.wide} unoptimized priority />
      <p className={styles.text}>
        {card.kind === "draw" ? "Call every match of the tournament, from round 1 to the champion, and see if your draw beats CourtTake’s." : "The day’s best matches, ATP and WTA. Pick your winners and see if you beat CourtTake."} It’s free, and you don’t need an account.
      </p>
      <div className={styles.links}>
        <Link href={card.kind === "draw" ? "/my-draw" : "/"} className={button.main}>
          {card.kind === "draw" ? "Make my own draw" : "Make my takes"}
          <Icon name="arrow" size={18} />
        </Link>
        {final && isDay(day) && (
          <Link href={`/recap/${day}`} className={button.quiet}>
            See how the day went
            <Icon name="arrow" size={18} />
          </Link>
        )}
      </div>
    </>
  );
}
