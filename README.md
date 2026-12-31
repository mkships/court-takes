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
| `npm run ratings -- <archive folder>` | Calculates the ratings again from a copy of the [match archive](https://github.com/Aneeshers/tennis-sackmann-archive) |
| `npm run practice -- <archive folder>` | Writes the practice day that Today shows until the live schedule is connected |
| `npm run db:load` | Puts the players and ratings in the database |
| `npm run db:generate` | Writes a migration after a change to `src/db/schema.ts` |

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/app` | Pages, one folder for each address |
| `src/components` | Parts used on more than one page |
| `src/lib/types.ts` | The shapes every feature shares |
| `src/lib/elo.ts` | The ratings model. Every win chance comes from `winChance` |
| `src/lib/scoring.ts` | Points, and which matches count |
| `src/lib/preview` | Match previews: `facts.ts` lists what the stats say, `generate.ts` has the prompt, `check.ts` rejects text the stats do not back, `plain.ts` writes it without AI |
| `src/lib/matches` | Fetches the schedule and scores: see [docs/match-data.md](docs/match-data.md) |
| `src/lib/daily-eight.ts` | How the eight matches are chosen |
| `src/lib/takes.ts` | The fan's picks |
| `src/lib/nav.ts` | The pages in the menus |
| `src/db/schema.ts` | Database tables |
| `src/data` | Calculated ratings |
| `scripts` | The ratings calculation and the database load |
| `drizzle` | Database migrations |

The product decisions and the design rules are in [AGENTS.md](AGENTS.md).

## Data

The schedule and scores come from the [Tennis API](https://tennis-api.com) once an hour. Its ids are matched to the archive's players in `player_ids`.

Ratings are calculated from the tennis datasets compiled by Jeff Sackmann, which are licensed [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). The source files are not in this repository.
