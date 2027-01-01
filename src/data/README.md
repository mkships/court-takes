# Calculated data

`npm run ratings -- <archive folder> <TennisMyLife folder>` writes these files. They hold ratings worked out from match results, not the results themselves.

| File | What it holds |
| --- | --- |
| `players.json` | Everyone who has a rating here |
| `ratings.json` | Today's ratings, for players active since January last year |
| `eras.json` | Seasons and best 52 weeks, for What If |
| `practice-day.json` | One past round with our chances, for Today. `npm run practice` writes it |
| `practice-previews.json` | The preview of each match in that round: form, serve numbers and earlier meetings. `npm run practice` writes it |
| `practice-titles.json`, `practice-round.json` | The practice draw: title chances before rounds 1 and 3, and the results of round 2. `npm run practice:titles` writes both |
| `practice-draw.json` | The same draw in full, with each player's rating before it and who won each match, for My Draw. `npm run practice:draw` writes it |
| `serve.json` | Share of service points won by tour and surface |

Do not import `players.json` or `eras.json` into a page: they are large. `npm run db:load` puts them in the database.

Results up to the 2026 French Open come from the tennis datasets compiled by Jeff Sackmann, licensed [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). These files are shared under the same licence. Results since then come from [TennisMyLife](https://stats.tennismylife.org/tennis-match-database), for non-commercial use only.

A player id such as `atp-tml-D0Q0` marks someone who is not in the archive's player list. The last part is their TennisMyLife id.
