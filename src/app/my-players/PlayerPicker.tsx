"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import pill from "@/components/Pill.module.css";
import { Ball, Ring } from "@/components/Ball";
import form from "@/components/Form.module.css";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import { searchPlayers, setFollow } from "@/lib/follows/actions";
import type { PlayerChoice } from "@/lib/follows/server";
import styles from "./my-players.module.css";

const TOURS = ["WTA", "ATP"] as const;

export function PlayerPicker({ followed, top }: { followed: PlayerChoice[]; top: PlayerChoice[] }) {
  const [following, setFollowing] = useState(() => new Set(followed.map((player) => player.id)));
  // A player who is unfollowed stays in place until the page is opened again, so a slip is easy to undo.
  const [shown, setShown] = useState(() => [...followed, ...top.filter((player) => !followed.some((other) => other.id === player.id))]);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ query: string; players: PlayerChoice[] }>();
  const [failed, setFailed] = useState(false);
  // The list of matches above would push this one down under the fan's finger, so it waits until they ask.
  const [changed, setChanged] = useState(false);
  const router = useRouter();
  const term = query.trim();

  useEffect(() => {
    if (term.length < 2) return;
    let old = false;
    const timer = setTimeout(async () => {
      const players = await searchPlayers(term).catch(() => []);
      if (!old) setFound({ query: term, players });
    }, 250);
    return () => {
      old = true;
      clearTimeout(timer);
    };
  }, [term]);

  function mark(id: string, on: boolean) {
    setFollowing((now) => {
      const next = new Set(now);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function toggle(player: PlayerChoice) {
    const on = !following.has(player.id);
    setFailed(false);
    mark(player.id, on);
    if (!shown.some((other) => other.id === player.id)) setShown((now) => [player, ...now]);
    if (!(await setFollow(player.id, on).catch(() => false))) {
      mark(player.id, !on);
      setFailed(true);
    } else setChanged(true);
  }

  const searching = term.length >= 2;
  const players = searching ? (found?.players ?? []) : shown;
  return (
    <>
      <label className={form.label} htmlFor="player">
        Find any player
      </label>
      <input id="player" type="search" className={form.input} placeholder="Such as Świątek or swiatek" autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} />
      <p role="status" className={styles.status}>
        {failed ? "That wasn't saved. Try again." : searching && found?.query === term && !players.length ? `No player matches "${term}".` : `Following ${following.size}. Tap a name to follow or unfollow.`}
      </p>
      {changed && (
        <button
          type="button"
          className={pill.pill}
          onClick={() => {
            setChanged(false);
            router.refresh();
            window.scrollTo({ top: 0 });
          }}
        >
          <Icon name="up" size={16} />
          Show their matches
        </button>
      )}
      <div className={styles.tours}>
        {TOURS.map((tour) => {
          const list = players.filter((player) => player.tour === tour);
          return (
            <section key={tour} aria-label={`${tour} players`}>
              <h2>{tour}</h2>
              <ul>
                {list.map((player) => (
                  <li key={player.id}>
                    <button type="button" aria-pressed={following.has(player.id)} aria-label={player.name} title={player.name} className={styles.player} onClick={() => toggle(player)}>
                      <PlayerPhoto player={player} size={40} />
                      <span className={styles.who}>
                        <b>{player.short}</b>
                        <small>{player.country}</small>
                      </span>
                      {following.has(player.id) ? <Ball size={20} /> : <Ring size={20} />}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
