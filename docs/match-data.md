# Match data

`syncMatches` fetches the schedule and scores and fills the `players`, `player_ids`, `tournaments` and `matches` tables. Read matches from those tables.

- `matches.id` stays the same from schedule to result. Save it against picks and predictions.
- `starts_at` is UTC, or null when no time is set. It can move until the match starts, so lock picks against the latest value.
- Player a and player b never swap once a match is stored.
- `status` is `scheduled`, `in_progress`, `finished`, `retired`, `defaulted`, `walkover` or `cancelled`. A pairing that leaves the schedule before it starts becomes `cancelled`.
- `sets` holds the score from player a's side. `tiebreak` is the loser's points. For a retirement, the last set may be unfinished.
- Challengers, ITF, qualifying and doubles are left out. Indoor hard counts as hard.
- `tournaments.country` is where it is played, as three letters, or null. The schedule has it in `country` and results in `countryAcr`.
- `tournaments.level` is `slam`, `finals`, `masters`, `team` or `tour`. The API does not tell 250s and 500s apart.

## Fetching

Vercel calls `/api/cron/matches` once an hour (`vercel.json`). It needs `DATABASE_URL`, `RAPIDAPI_KEY` and `CRON_SECRET`. `planCalls` then decides what to ask for, and `match_fetches` records it, so 24 hours stay inside the free plan's 50 requests.

| Request | When | Requests |
| --- | --- | --- |
| Schedule, both tours | Every 8 hours | 1 a page |
| One match | For each Daily Eight match, from 95 minutes after its start (150 for best of five) until it has a score, for up to 6 hours | 1 |
| Results, for each tour | At most every 3 hours, while other matches on that tour have started and have no result | 1 a page |
| Matches in play, both tours | When a match started in the last 5 hours and is not marked as in play yet. The first to be dropped when requests run low | 1 |

Each run then makes predictions and chooses the Daily Eight (`src/lib/predict`), which costs no requests.

Load the archive's players first. The API's players are matched to them by name, and nothing is saved for a tour that has no players. A player with no match in the archive is added without a rating.

Both lists ask only for tour-level events. Without that filter, ITF and Challenger rows fill a page of 500 in two days.

In a simulation, a United Cup day of five to eight matches takes 17 to 25 requests, and a week with 22 matches a day, or 64, takes 37 to 40. The Daily Eight get their scores within an hour of ending.

The look-up of one match reads the API's unofficial score. It has no tiebreak points, and a match that stopped early gets nothing from it, so those wait for the results list.

Once a result is official, the look-up drops `liveResult` and has only `result`, such as `4-6 6-3 6-4`, with no winner. The API's lists write scores from the winner's side, so we don't guess from it: if the backup has no score either, the same run asks the results list, which puts the winner first. Seen on 1 January 2027, 100 minutes after the first real match ended.

### Backup for scores

When a Daily Eight match should be over and the Tennis API failed, had no requests left for it, or still has no score 4 hours after the start (6 for best of five), `src/lib/matches/backup.ts` reads `https://tenisscore.com/api/directo`. That is at most one request an hour for all matches together, it stops 12 hours after the start, and it does not count towards the 50.

- It only fills in a missing score. It never adds a match, moves a start or changes a result we have. If the results list later says something else, that wins.
- Its ids are its own, so a match counts as the same when both players' names fit and the starts are within 12 hours. Names can be short, such as `Teichmann J.`.
- `terminados` holds about a day of finished matches. `est` is `final` once confirmed, `gan` is the winner (1 or 2), `m.g` is each player's games by set, `m.tbp` the tiebreak points and `fin` the reason a match stopped early. We take only confirmed, complete scores.
- It is another site's file with no promise behind it, read on 2026-12-31. If it changes or goes away, the run reports a problem and carries on.

### Official rankings

Vercel calls `/api/cron/rankings` every hour, but it asks only once a week: one request a tour, `/tennis/v2/<atp or wta>/ranking/singles?pageSize=500&pageNo=1`, for the top 500. `date` on each row is the Monday it was published. It asks from Tuesday 06:00 UTC, waits 20 hours after any try, stops after three tries for each Monday, and leaves the last 12 requests of a day to the matches. We don't know yet what time a new list appears. All of the top 100 match a player we know. The rest are matched where they can be, and nobody is added. Read on 2026-12-31.

### Draws

Vercel calls `/api/cron/titles` once an hour, half an hour after the matches. `planDraws` asks for a tournament's draw once its first matches are listed, so most tournaments cost one request in all. It asks again only if a qualifier is still missing after play begins, and never when 12 or fewer requests are left. The requests count in `match_fetches` as `draw`.

The address is `/tennis/v2/tournament/<atp or wta>/<name>/<year>/draws`, with the API's full name for the event (`tournaments.source_name`). `draw` numbers the matches of a round from 1, and matches 2n-1 and 2n lead to match n of the next round. A bye has `isBye: true` and no second player. Read on 2026-12-31 from one finished draw of 28.

## What real responses showed

Read on 2026-12-31: the schedule, matches in play and results for that week, plus results from the first days of Wimbledon, a Davis Cup weekend, a Billie Jean King Cup weekend, the start of January 2026, and both top 500 rankings.

- **Results are late.** At 06:27 UTC, matches that had started from 00:43 were missing from results, though looking up one of them gave its final score, marked unofficial. A second match had its score there within about two hours of starting. Every match from the day before was there.
- **Start times change once play begins.** Matches listed for 05:30 moved to 06:05 and 06:10 when they started. Lock picks on the time held before the start, and treat it as an estimate.
- An unset time is null. Those matches still list both players.
- Tiebreaks are the loser's points, and the winner's games come first: `6-7(4) 7-5 6-3`. Retirements end in `ret.`, and walkovers are `w/o`.
- Names are first name first. Some have extra middle or family names, so `findPlayer` allows for those within one country. A few use another first name, such as Cori Gauff: add those to `ALSO` in `names.ts`.
- All of the top 100 on both tours match a rated player. From 101 to 200, 82 ATP and 83 WTA players match. The rest have no match in the archive.
- The United Cup comes as an ordinary tour event, once for each tour. We store it as a team event.
- Level 5 includes zone groups of the Davis Cup and Billie Jean King Cup. We leave those out.
- Team tie names carry the score, such as `HUN-USA 0-4`. We remove it.
- An event's date is its Monday, which can be after its first match. We store the earlier day.

## Still to check

- How a draw looks before it is finished, and where the API puts a tournament that starts in December
- How soon a result appears after a match ends
- A slam day's schedule, which may need a second page of 200
- Masters events, tour finals and an Australian Open or US Open: none were in the responses
