# CourtTakes

Debate tennis takes. Eight matches a day, a win chance with a reason for each, and your picks against the model's. Free, for ATP and WTA fans.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. Pages that need no data work without a database. For the rest, copy `.env.example` to `.env.local`, set `DATABASE_URL`, then run `npm run db:migrate` and `npm run db:load`.

The sample match previews are at `/match/sample-gauff-osaka` and `/match/sample-first-meeting`. They never open on the public site.

| Command | What it does |
| --- | --- |
| `npm test` | Runs the tests in `tests/` |
| `npm run lint` and `npm run typecheck` | Check the code |
| `npm run ratings -- <archive folder> <TennisMyLife folder>` | Calculates the ratings again. See below |
| `npm run practice -- <archive folder>` | Writes the practice day that Today shows until the live schedule is connected |
| `npm run previews:compare` | Has three Claude models write the same eight previews. Needs `ANTHROPIC_API_KEY` in `.env.local` |
| `npm run practice:titles -- <archive folder>` | Writes the practice draw that Title chances shows while no real draw is stored |
| `npm run practice:draw -- <archive folder>` | Writes the whole practice draw that My Draw uses |
| `npm run titles:check -- <archive folder>` | Compares title chances with who won each tournament since 2015 |
| `npm run db:load` | Puts the players and ratings in the database |
| `npm run db:generate` | Writes a migration after a change to `src/db/schema.ts` |

## Update the ratings

The ratings need a copy of the [match archive](https://github.com/Aneeshers/tennis-sackmann-archive), which ends with the 2026 French Open, and the results since then from [TennisMyLife](https://stats.tennismylife.org/tennis-match-database). Git ignores `data/`, so keep both there. Download last year's results too, because they help to match the players in the two sources.

```bash
git clone --depth 1 https://github.com/Aneeshers/tennis-sackmann-archive data/archive
for file in 2025 2025_wta 2026 2026_wta; do
  curl -sSf --create-dirs -o "data/tennismylife/$file.csv" "https://stats.tennismylife.org/data/$file.csv"
done
npm run ratings -- data/archive data/tennismylife
npm run db:load
```

The script prints how often the favourite won against what the model expected, and any player it could not find in the archive.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/app` | Pages, one folder for each address |
| `src/components` | Parts used on more than one page |
| `src/lib/types.ts` | The shapes every feature shares |
| `src/lib/elo.ts` | The ratings model. Every win chance comes from `winChance` |
| `src/lib/scoring.ts` | Points, and which matches count |
| `src/lib/what-if` | Match maths, players and shared links for What If |
| `src/lib/players`, `src/lib/h2h` | What the player and head-to-head pages count and say |
| `src/lib/preview` | Match previews: `facts.ts` lists what the stats say, `generate.ts` has the prompt, `check.ts` rejects text the stats do not back, `plain.ts` writes it without AI |
| `src/lib/matches` | Fetches the schedule and scores: see [docs/match-data.md](docs/match-data.md) |
| `src/lib/results` | Reads the results files and keeps past results in the database |
| `src/lib/titles` | Title chances: `chances.ts` works them out from a draw, `store.ts` fetches draws and saves the chances |
| `src/lib/draw` | My Draw: a fan's call on every match, its points and its share link |
| `src/lib/daily-eight.ts` | How the eight matches are chosen |
| `src/lib/takes.ts` | The fan's picks in the browser |
| `src/lib/takes`, `src/lib/follows`, `src/lib/leaderboard` | Saved picks, followed players and the leaderboard |
| `src/lib/account` | Sign-in, guests and fan names |
| `src/lib/nav.ts` | The pages in the menus |
| `src/db/schema.ts` | Database tables |
| `src/data` | Calculated ratings |
| `scripts` | The ratings calculation and the database load |
| `drizzle` | Database migrations |

The product decisions and the design rules are in [AGENTS.md](AGENTS.md).

## Data

The schedule and scores come from the [Tennis API](https://tennis-api.com) once an hour. Its ids are matched to the archive's players in `player_ids`.

Ratings are calculated from the tennis datasets compiled by Jeff Sackmann, which are licensed [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Results since the 2026 French Open come from [TennisMyLife](https://stats.tennismylife.org/tennis-match-database), which allows personal, educational and non-commercial research use. The source files are not in this repository.
