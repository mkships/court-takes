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
- A 50-50 match has no favourite, so neither side is a Hot Take.
- A practice day replays a past round. Its picks stay in the browser and never count for points, streaks or the leaderboard.

## Data

- Never commit source data files or offer them for download. `/data` is ignored by git.
- Credit every source on the site.
- ATP and WTA ratings are separate scales. Never compare one with the other.
- Player ids are ours: tour and Sackmann number, such as `wta-216347`. Other sources' ids go in `player_ids`.
- Times are UTC. Convert them to the fan's timezone in the browser.
- Scores refresh every 45 to 60 minutes, so say when they were updated and never call them live.

## Design

The site looks like a court seen from the stands. It is calm and dense, with a few moments that pop.

- **The net is our signature.** It stands where the model puts it, so a 62% favourite gets 62% of the court. `Court` draws it large and `NetBar` draws it small. Use `NetBar` wherever two players share a win chance, not a plain progress bar.
- **The wall is plum**, on every page: the header, the scoreboard and a picked player. It never changes with the surface.
- **The court takes the day's surface.** Wrap a page or a block in `data-surface="hard"`, `"clay"` or `"grass"`. Courts, links and headlines pick it up.
- **Lines are white and corners are square**, as on a court.
- **Optic yellow is only ever a tennis ball.** Not a button, an outline or a highlight. Mark the active page with a white line, and make the main button white on a court or plum on a page.
- Use the colours in `src/app/globals.css`, never a raw hex. No gradients. Day is the default theme. Check Night too.
- Archivo is the only typeface. Names, percentages and scores use its condensed width, through the `figures` class.
- Talking points are written as takes, in a full sentence, not as a big number with a label.
- Mark right and wrong picks with ticks and crosses, not green and red: green means grass and clay is close to red.
- Never: cards inside cards, rows of pills or badges, sparkle icons, headshots made by AI, or another tennis site's look.
- Design for a 390px phone first. Tap targets are at least 44px.

## Working in the repo

- Each feature gets its own folder in `src/app` and `src/lib`. Put a part in `src/components` once two pages use it.
- Add a page to `src/lib/nav.ts` when it exists, not before.
- Pick buttons read and change picks only through `src/lib/takes.ts`, so every page shows the same picks. `Court` in `src/components` draws one match with its pick buttons.
- `getToday` in `src/lib/today.ts` is the one place the Today page gets its matches.
- A change to the tables needs a new migration. Never edit one that is already on `main`.
- Vercel puts `main` online after each push. Search engines are asked not to list the site: remove `robots` in `src/app/layout.tsx` at launch.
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
