# Match data

`syncMatches` fetches the schedule and scores and fills the `players`, `player_ids`, `tournaments` and `matches` tables. Read matches from those tables.

- `matches.id` stays the same from schedule to result. Save it against picks and predictions.
- `starts_at` is UTC, or null when no time is set. It can move until the match starts, so lock picks against the latest value.
- Player a and player b never swap once a match is stored.
- `status` is `scheduled`, `in_progress`, `finished`, `retired`, `defaulted`, `walkover` or `cancelled`. A pairing that leaves the schedule before it starts becomes `cancelled`.
- `sets` holds the score from player a's side. `tiebreak` is the loser's points. For a retirement, the last set may be unfinished.
- Challengers, ITF, qualifying and doubles are left out. Indoor hard counts as hard.
- `tournaments.level` is `slam`, `finals`, `masters`, `team` or `tour`. The API does not tell 250s and 500s apart.

## Fetching

Vercel calls `/api/cron/matches` once an hour (`vercel.json`). It needs `DATABASE_URL`, `RAPIDAPI_KEY` and `CRON_SECRET`. `planCalls` then decides what to ask for, and `match_fetches` records it, so 24 hours stay inside the free plan's 50 requests.

| Request | When | Requests |
| --- | --- | --- |
| Schedule, both tours | Every 8 hours | 1 a page |
| Results, for each tour | When a match on that tour started at least 50 minutes ago and has no result | 1 a page |
| Matches in play, both tours | When a match has started. The first to be dropped when requests run low | 1 |

Load the archive's players first. The API's players are matched to them by name, and nothing is saved for a tour that has no players. A player with no match in the archive is added without a rating.

## Still to check against real responses

The code follows the API's field tables (docs.tennis-api.com, read on 2026-12-31). No real response has been seen yet.

- Page sizes, and whether a slam day fits on one page
- How soon a result appears after a match ends
- How tiebreaks are written, and whose points come first
- The order of first and last names
- Whether level 5 brings in minor team ties, and whether the United Cup is in it
- Whether times are good enough to lock picks against
