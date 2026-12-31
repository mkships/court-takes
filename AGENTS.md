# CourtTakes: decisions and working notes

Read this before you change anything. Add to it when a decision changes.

## What it is

- A free companion site for ATP and WTA fans. It stays free: no odds, money, prizes, ads or paid features.
- ATP and WTA ship together, in every feature.
- Every win chance has a reason, written only from stored numbers.
- Left out of the first version: live point scores, comments, a native app, Challengers and ITF.

## Words

| Name | What it means |
| --- | --- |
| Daily Eight | The day's eight matches, the same for every fan: four ATP and four WTA |
| My Takes | The fan's own picks |
| Fan Takes | How fans split on a match |
| Model's Take | The model's prediction |
| Hot Takes | Picks against the favourite |
| What If | The simulator |
| Track Record | Past predictions, the fan's and the model's |

Buttons and instructions can use plain words such as "pick".

## Rules of the game

- A right pick earns 50 divided by the model's chance, using the whole per cent on the page.
- A retirement counts once a set was completed. Before that it is void, and so is a walkover.
- The model's prediction is written once and never changed. Picks lock at the earliest time a match could start.
- A streak counts days with picks, not right picks. Days with no matches do not break it.
- Anyone can pick without an account.
- The leaderboard counts the Daily Eight only, by week or by slam. The Model's Take is shown without a rank.
- Other fans see a fan name, never a real name or an email.
- A 50-50 match has no favourite, so neither side is a Hot Take.
- A practice day replays a past round. Its picks stay in the browser and never count for points, streaks or the leaderboard.

## Choosing the day's eight

- `predictAndChoose` in `src/lib/predict` runs after every match fetch. It is the only code that writes `predictions` and `daily_eight`.
- A match gets its prediction once it has a start time within 48 hours. No start time, or a player without a rating, means no prediction, so it can't be picked.
- A Daily Eight day is a UTC day. Its eight opens 12 hours before the first match.
- A chosen match is never swapped out, because fans have picked it. If it is called off, another match takes the next number. If it moves to the next day, it stays in the first one.
- A tour whose start times are still to come keeps its four places until the last moment. Then the other tour fills them.
- `predictions.why` is a plain sentence from the ratings, stored with the prediction. Pages show the preview's line instead once there is one.

## Match previews

- The AI gets only the facts from `buildFacts`. `checkTake` then rejects any number, name, topic or comparison the facts do not back. After two rejections the page uses plain sentences built from the stats.
- Loosen the check only with a test for the sentence it wrongly refused.
- A preview is written once per match and stored with its stats. MK's limit is $20 a month for AI (`MONTHLY_LIMIT_USD`). Claude Opus 5.6 writes until $16 is spent, then Claude Sonnet 5.6, then plain text. Pass `spentThisMonth()` and the limit to `writePreview` on every call.
- Set `statsTo` to the date of the newest result. Past 21 days old, the results are not called form.
- The board's one-line reason is `take.line.text`.

## Recap, share cards and Track Record

- `src/lib/recap/picks.ts` is the only place these pages read fans' saved picks from.
- A share link holds only the picks. Names, chances and results are looked up when it opens. The card shows the picks until every match is over, then the result.
- A link to practice picks must never show the practice results. `practice` and `practice-results` are separate addresses for that reason.
- `src/lib/share/card.tsx` is drawn by next/og, which can't read CSS variables, so its colours are written out. Change them together with `globals.css`.
- Track Record counts every locked prediction that has a result. Void matches are listed but not counted, and nothing is ever filtered out.
- Fan Takes stay hidden for a match until 20 fans have picked it.
- The record does not compare the model with the rankings: rankings are not stored with each prediction.

## Data

- Never commit source data files or offer them for download. `/data` is ignored by git.
- Credit every source on the site: Jeff Sackmann (CC BY-NC-SA 4.0) and TennisMyLife for results and ratings. Both allow non-commercial use only.
- ATP and WTA ratings are separate scales. Never compare one with the other.
- Player ids are ours: tour and Sackmann number, such as `wta-216347`. Someone who is not in Sackmann's list gets the number of the source that brought them: `atp-tml-D0Q0` from TennisMyLife or `wta-api-216` from the Tennis API. Other sources' ids go in `player_ids`.
- Times are UTC. Convert them to the fan's timezone in the browser.
- Scores refresh every 45 to 60 minutes, so say when they were updated and never call them live.

## Design

The look is calm and dense, with a few moments that pop.

- Use the colours in `src/app/globals.css`, never a raw hex. Day is the default theme. Check Night too.
- The top banner is always blue. Every other accent takes the colour of the day's court: wrap a page or a block in `data-surface="hard"`, `"clay"` or `"grass"`.
- Lime marks what is active, picked or ready to share. Never use it as decoration, on large areas or for text on a light page.
- A gradient or a bright colour needs a job. Without one it looks like AI slop, so leave it out.
- Archivo is the only typeface. Names, percentages and scores use its condensed width, through the `figures` class. The one exception is the What If ticket, which uses Besley to look like an old match ticket.
- Mark right and wrong picks with ticks and crosses, not green and red: green means grass and clay is close to red.
- Never: hero banners, cards inside cards, rows of pills or badges, sparkle icons, headshots made by AI.
- Design for a 390px phone first. Tap targets are at least 44px.

## Working in the repo

- Each feature gets its own folder in `src/app` and `src/lib`. Put a part in `src/components` once two pages use it.
- Add a page to `src/lib/nav.ts` when it exists, not before.
- Pick buttons read and change picks only through `src/lib/takes.ts`, so every page shows the same picks. `Court` in `src/components` draws one match with its pick buttons.
- Save a pick with `savePick` and read them with `src/lib/takes/server.ts`. Never store results or points: `settle` in `src/lib/scoring.ts` works them out.
- A fan can give a reason for a pick, chosen from `REASONS` in `src/lib/takes/reasons.ts`. There is no free text, so there is nothing to moderate. Changing the side clears it. `PickReason` asks for it, and `FanReasons` shows each side's reasons once picks lock and 20 fans gave one.
- `currentFan` in `src/lib/account/session.ts` says who is visiting. A guest is a user made at the first pick or follow, and `moveGuest` moves them into an account.
- `getToday` in `src/lib/today.ts` is the one place the Today page gets its matches. It gives a real day when there is one, however short, and the practice day otherwise.
- `useDay` in `src/lib/today-state.ts` says whether a match is open, locked, under way or over. A match with `real` set saves its picks on the server. Without it they stay in the browser.
- A change to the tables needs a new migration. Never edit one that is already on `main`.
- Vercel puts `main` online after each push. Before each live build, `scripts/release.ts` runs the migrations and loads the players and ratings. Previews have no database. Search engines are asked not to list the site: remove `robots` in `src/app/layout.tsx` at launch.
- Before you push: `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
