# Calculated data

`npm run ratings -- <archive folder>` writes these files. They hold ratings worked out from match results, not the results themselves.

| File | What it holds |
| --- | --- |
| `players.json` | Everyone who has a rating here |
| `ratings.json` | Today's ratings, for players active since January last year |
| `eras.json` | Seasons and best 52 weeks, for What If |
| `practice-day.json` | One past round with our chances, for Today. `npm run practice` writes it |
| `serve.json` | Share of service points won by tour and surface |

Do not import `players.json` or `eras.json` into a page: they are large. `npm run db:load` puts them in the database.

The results come from the tennis datasets compiled by Jeff Sackmann, licensed [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). These files are shared under the same licence.
