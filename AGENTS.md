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
| Daily Takes | The day's matches to pick, the same for every fan. Eight for now, four ATP and four WTA. It was called the Daily Eight until 1 January 2027, when MK asked for a name that isn't tied to a number, so a day can have more or fewer. The code still says `eight` |
| My Takes | The fan's own picks |
| Fan Takes | How fans split on a match |
| CourtTake AI | The one rival, everywhere: it picks a winner, gives the chance and explains why in the preview. MK, 2 January 2027: "To a casual user - everything behind the scenes is just AI. Model and AI writes are just words for them. It's AI - simple". So no page says "CourtTake AI" on its own or "the model". Before that, CourtTake AI was the model and CourtTake AI only the text that AI wrote. The chances still come from our ratings and only the previews are written by AI: `/credits#courttake-ai` says so in two sentences, and the footer links to it |
| Hot Takes | Picks against the favourite |
| What If | The simulator |
| My Draw | The fan's call on every match of a whole tournament |
| Track Record | Past predictions, the fan's and the model's |

Buttons and instructions can use plain words such as "pick".

## Rules of the game

- A right pick earns 50 divided by the model's chance, using the whole per cent on the page.
- A retirement counts once a set was completed. Before that it is void, and so is a walkover.
- The model's prediction is written once and never changed. Picks lock at the earliest time a match could start.
- A streak counts days with picks, not right picks. Days with no matches do not break it.
- Anyone can pick without an account.
- The leaderboard counts the Daily Takes only, by week or by slam. CourtTake AI is shown without a rank.
- Other fans see a fan name, never a real name or an email.
- A 50-50 match has no favourite, so neither side is a Hot Take.
- A practice day replays a past round. Its picks stay in the browser and never count for points, streaks or the leaderboard.

## Choosing the day's eight

- `predictAndChoose` in `src/lib/predict` runs after every match fetch. It is the only code that writes `predictions` and `daily_eight`.
- A match gets its prediction once it has a start time within 48 hours. No start time, or a player without a rating, means no prediction, so it can't be picked.
- A day of Daily Takes is a UTC day. Its eight opens 12 hours before the first match.
- A chosen match is never swapped out, because fans have picked it. If it is called off, another match takes the next number. If it moves to the next day, it stays in the first one.
- A tour whose start times are still to come keeps its four places until the last moment. Then the other tour fills them.
- `predictions.why` is a plain sentence from the ratings, stored with the prediction. Pages show the preview's line instead once there is one.

## Match previews

- On the match's page the comparison (`Side by side`, form) comes right after the card on a phone and stands beside it on a laptop, so the order means the same at every size. The card's strip has the time or how the match stands, and the header has the tournament.
- The AI gets only the facts from `buildFacts`. `checkTake` then rejects any number, name, topic or comparison the facts do not back. After two rejections the page uses plain sentences built from the stats.
- The AI, the facts and the check all say "the model". `named` turns that into CourtTake AI where a page shows it.
- Loosen the check only with a test for the sentence it wrongly refused.
- `writeUpcoming` in `src/lib/preview/upcoming.ts` runs every hour and is the only code that writes `match_previews`. It covers matches that start within 30 hours and have a prediction, the Daily Takes first, and uses the prediction's own chance.
- A preview is written once per match and stored with its stats. Plain text that cost nothing, because there was no key, no money or no API, is replaced when AI is available again. The one other exception is a new ranking list before the match: every hour `writeUpcoming` puts the new rankings into the stored stats, and writes the text again only if it no longer passes `checkTake`. The cost of both versions is added up, and the limit still holds. MK's limit is $20 a month for AI (`MONTHLY_LIMIT_USD`). Claude Sonnet 5.6 writes (MK's pick from `npm run previews:compare`), Claude Opus 5.6 steps in when Sonnet is down or declines, and plain text is used once the limit is reached. Pass `spentThisMonth()` and the limit to `writePreview` on every call.
- Set `statsTo` to the date of the newest result. Past 21 days old, the results are not called form: the fact gives the month they run to. Past 75 days they are left out.
- The board's one-line reason is `take.line.text`.
- `past_results` holds every tour-level singles match since 1968. `updateResults` in `src/lib/results/update.ts` fills it from the archive and TennisMyLife every eight hours, and may replace any row, so never store a row's id. Sort by `played_on`, then `position`. No preview is written until every season is in, because head-to-heads would be wrong.
- `buildStats` in `src/lib/preview/stats.ts` works out form, meetings and serve numbers from past results. A meeting counts even where the source has no court for it, as for some team ties, so the count is the same as on the players' pages. Then the facts say nothing about the courts they met on. The practice day's previews are in `src/data/practice-previews.json`: run `npm run practice` again after changing `winChance`, `buildFacts` or `plainTake`.

## What If

- It is a game, and MK calls it the most exciting feature: "this is something that is not present on other apps". The fan sets up a match, calls the winner, and only then is it played. Nothing about the chances or the result shows before the pick. MK: "If at the first instance, we already show what can happen - there is not much incentive for user to then click".
- A pick draws a ticket number, and that number plays the match: the same number and matchup always give the same score. Other players or years make a new match that waits for a pick. Another court or length plays it again at once with the same pick, because MK sees the surface debate as "a big draw".
- **A pick stands.** The other side fades and can't be picked any more, as MK asked. "Simulate again" makes the page blank for a new call.
- An address with `no` is a played ticket, and one without is a match still to play. `toQuery` and `fromQuery` in `src/lib/what-if/matchup.ts` keep to that, and so do the page's description and the share picture.
- A pick that came with a link stays on the ticket but is not the visitor's: no ball, no "You called it".
- The chance is `winChance` and nothing else. The count of right calls lasts for the visit and is never saved.
- **The fan's first call on a match is saved** in `what_if_picks` (`saveCall`), from 1 January 2027, because MK wants our own record of what fans believe. It is saved only if this visit has not shown the chances for those two on that court, so it is the fan's own view. Nothing on the page says so or waits for it. It holds the pick and nothing from the ratings, so our record stays apart from licensed data. When a guest expires, the call stays without them, and when an account is deleted, its calls go too.
- The second row of the header has "Dream matches", with the examples as pills, and "Any two players", with a search for each side. The names in the match are plain text: MK wants no second way to change a player there. That is the only row of examples on the site.
- `Career` shows the versions of a player: Peak and Now are small pills, and every season is a bar, as high as the player was good on the chosen court, and a tap or a drag picks one. Bars are measured against the player's own career, so they say nothing about the match.
- `Explained` has two halves, in this order. **Why the favourite wins it that often** comes first, because MK missed it: "why would Federer win 60% of time in this rivalry and on this surface". It has a case for each player, the two versions in numbers, and how the chance builds up from 50%. Then comes how this one match went, set by set, with its numbers and how usual the score is.
- `src/lib/what-if/why.ts` writes the cases from real results of those exact years (`facts.ts` reads them), and serve and return are measured against the tour of the time. They are the reasons behind the ratings, not a second model: the chance stays `winChance`. A claim needs enough matches and a clear gap, and a player without one gets what is level.
- **The explanation is drawn, and every picture has numbers in it.** MK called the information perfect and asked for "some visual pop and flair". `ChanceCourt` draws the chance on a court as wide as 100%: the net is 50%, and the ball lies on the chance. It has that one number only, because MK asked what the steps in between were when they lay on the court too. They are under "How it adds up", each with the chance before and after. `Figures.tsx` has the rest: a trophy for every slam, a bar for each player, numbers that face each other, and the three courts in the ticket's colours. The words beside a picture say the same, so nothing is only drawn.
- **Each slam has its own trophy** (`Trophy`), as MK asked, and the women's differ from the men's except at the US Open. MK wants them "small and tiny", 28px at most, and turned down a simpler, rounder set: keep the drawings as they are and change only the size. They are our own: `scripts/draw-trophies.ts` makes the seven files in `public/trophies`, and its colours are written out there. MK sent photos of the real cups to draw from. Never put those on the site or in the repo: only the two Wimbledon photos have an open licence. The count and the name of the slam stand beside them. `slamOf` in `why.ts` brings together the spellings in past results.
- These pictures move once, when the fan scrolls to them (`data-scene`), and stand still for a fan who prefers less motion.
- `src/lib/what-if/story.ts` writes the match from the simulated points. None of this is AI, because fans can simulate without a limit. Never let it say how a real player plays: the serves are the tour's average, bent to fit the chance.
- `playMatch` counts more than the score. A change to it must not draw random numbers in another order, or every shared ticket gets a new result.
- **Blank, then everything.** The page has its full shape before a pick, with dashes, an empty chart and a blank ticket. The pick opens all of it at once, within about a second. MK: "Just show everything blank, let them pick a side and then boom show everything". Nothing moves when it opens, except that the explanation can get a line longer.
- The match is on the left in the site's own look: court and match length, photos, names, picks, chances. Only the ticket on the right is vintage. MK turned down a page that was one big ticket ("too much AI slop") and one with the match in a boxed form.
- The photos are smaller than on other pages. MK: "Images are not our forte as of now".
- **Each player is one card** (`PlayerCard`), as MK asked: a square photo, the flag, the name and the chosen years. MK: "our images look best at certain square-ish dimensions", and "now everything is just information. Your only action starts at picking". So nothing in it can be pressed: the career bars are under it. The flag is on the pick button too, except for a neutral player. MK turned down blurred backgrounds beside the photos.
- Every face in it is about the same size and in the middle: `src/data/faces.json` says where each one is.
- The whole ticket is in the court's colour with one chalk white printed on it. MK turned down a coloured band over cream paper. Hard is Australian Open blue, clay Roland Garros terracotta and grass Wimbledon green. The type is Besley.
- There is an empty box for every set the match could have, so nothing moves when the score is printed. The winner of a set has the filled box.
- The ticket says "CourtTake AI" for the model's chance, as the rest of the site does.
- Every line on the ticket says something about the match. MK called "Admits one argument" AI slop. "Simulated match, not a real result." stays, as fine print.
- Under the result the ticket says how often that happens ("That happens 15 times in 100."), because people MK showed it to didn't believe a 56% favourite could win in three. MK: "this stat being in the ticket helps a lot". It is about this winner in this many sets, the same number as in "How often it ends like this".
- `src/app/what-if/ticket/route.tsx` draws the share picture with next/og, so its colours are written out. Change them together with the `--ticket` colours in `globals.css`.

## Title chances

- They are worked out exactly from the draw, with `winChance` for every match. There is no simulation and no second model.
- The chances as each round begins are written once and never changed. The page shows today's number and the one before the first match.
- A place with no player yet counts as a typical qualifier, and the page says the numbers don't add up to 100% yet.
- Never show a draw with a gap: `parseDraw` turns it down instead of guessing.
- A test version has no database, so Matches shows the practice draw with made-up start times and says so. The live site never does.
- After a change to `winChance`, run `npm run practice:titles` and `npm run titles:check`.

## My Draw

- MK asked for it: fans predict an entire draw, for every slam and Masters. `/my-draw` has the page and `src/lib/draw` the rules. MK, 1 January 2027: the Australian Open only to begin with. It stays on its branch and makes its debut when the real 2027 draw is out. Until then it is a test version on the 2026 draw, kept in the browser.
- A part is 16 places that play down to one, and the last page is what is left. That keeps 127 calls on nine screens, and it works for a draw of 32, 64, 96 or 128.
- A call is a **place** in the draw, not a player. A qualifier who gets a name, or a lucky loser who takes over from someone who pulls out, keeps the calls made for that place.
- Every round is worth 640 points in a draw of 128: 10 for a match in round 1, and twice as much each round. This is not the Daily Takes' 50 divided by the chance, because then round 1 would outweigh the final.
- A Hot Take in a draw is a winner that CourtTake AI's own draw doesn't have there. It earns half as much again. On 60 slams since 2018, a fan who backs close upsets then does as well as CourtTake AI on average, and beats it about four times in ten. Check that again before you change a number.
- CourtTake AI's own draw is the favourite in every match, from the ratings before round 1.
- Whoever goes through counts, by a walkover or a retirement too.
- A shared link has one bit for each match, top or bottom. Never change the order of matches or places, or old links show other calls.
- `scripts/build-practice-draw.ts` puts the best seed of each part on its outer side, because the results alone would put the champion on top.

## Recap, share cards and Track Record

- `src/lib/recap/picks.ts` is where these pages read fans' saved picks for the score. My Takes in Track Record also shows the streak and each pick of the last two weeks, from `src/lib/takes/server.ts`. `/track-record?show=mine` or `?show=model` opens one of the two, and without it a fan with picks gets their own.
- A share link holds only the picks. Names, chances and results are looked up when it opens. The card shows the picks until every match is over, then the result.
- A link to practice picks must never show the practice results. `practice` and `practice-results` are separate addresses for that reason.
- `src/lib/share/card.tsx` is drawn by next/og, which can't read CSS variables, so its colours are written out. Change them together with `globals.css`. A card looks the same in Day and Night.
- A card is a poster, not a piece of a page: MK found the white version "bland and like a screenshot". It lies on the corner of a court in the surface's colour, with a ball on the line, and the players are on a white sheet. No line passes behind words. This is the one place where a court colour fills the background.
- The card never lies in a page: MK found that "weird". `ShareDialog` is a button that opens it in a pop-up, with Share link and Save image. It stands where the picks or the score are summed up: the list at the end of the Daily Takes, and the score panel of the recap.
- Give the words above and below the sheet room: one title, then a number with its label under it. MK found them "too tightly maintained".
- Cards use the site's icons through `CardIcon` in the same file, which draws `Icon.tsx` and fills in the colours: the flame before a Hot Take and the cup before a total. Not on every row's points, and MK's "no need to overdo it" counts here too.
- A card travels without the footer, so one line of fine print points to the credits page. That is enough for photos under CC0, public domain or version 4.0 of the CC licences. Older versions ask for the photographer's name with every copy, so those players get initials on a card (`creditByLink`).
- Shared cards print `/credits`. If that page moves, redirect the old address.
- Cards are sent as JPEGs: with photos a PNG can be too large for WhatsApp to show.
- Track Record counts every locked prediction that has a result. Void matches are listed but not counted, and nothing is ever filtered out.
- Fan Takes stay hidden for a match until 20 fans have picked it.
- The record does not compare the model with the rankings: rankings are not stored with each prediction.

## Matches

- **It is a plain list, and it stays one.** MK: "this is simple stuff like a tennistack feature. Just list matches in a clean, nice way". The title is the date and nothing more. MK called a line such as "4 matches, the first at 07:30" and a panel of highlights beside the date AI slop.
- One block for each tournament (`Event`), one line for each match (`MatchLine`): time, players with their numbers and chances or their score, then CourtTake AI's reason. The columns are set once, on the block. The whole line opens the preview.
- The reason has its own column in dark text because MK found it "not even given the importance". It is headed "CourtTake AI", whoever wrote the reason. After a match the column has who CourtTake AI had, with a tick or a cross.
- Under an AI reason stand one or two more sentences from the same stored preview (`moreOf`), because MK asked for more of CourtTake AI. They leave out what the columns beside them already say. On a phone the line keeps the one sentence, and a "More" pill opens the others over the page (`MoreTake`), as MK asked after the UX review.
- Beside each player stand the ranking, head-to-head wins and the last ten matches, because MK asked for more insight in the free space. `numbersOf` reads them from the stats stored with the preview, so they cost no request and no AI, and a match without a preview has none yet. On a phone they are one small line under the name.
- Say a thing once: a tour or round that every match shares stands in the heading, not on each line.
- A tournament has the flag of the country it is played in, level with the top of its name, and a small mark in the court's colour stands beside "Hard". `tournaments.country` comes from the Tennis API with the schedule. Without one there is no flag.
- Players have a flag and no photo here, because half of them would be initials.
- Matches without a start time have no prediction, so they are short lines at the end of their tournament.
- A match of the Daily Takes says so in small words under its time, and a ball stands after the player the fan picked. Those are the only signs of the game here: there are no pick buttons, because the line opens the preview and the pick is made there.
- `reasonOf` in `src/lib/preview/line.ts` uses the prediction's reason where the preview's line is only "The model leans Kym.", which the chances already say.

## Player and head-to-head pages

- `/players` and `/players/wta` show a tour's official top ten beside our Elo top ten, and `/players/<tour>/ranking` and `/elo` the full hundred. MK asked for these two lists and no more. `/player/<id>` is one player, `/h2h` finds a pair and `/h2h/<id>/<id>` is any two from the same tour. All of them read `past_results` through `src/lib/players/read.ts`.
- The official ranking is in `rankings`. `syncRankings` fetches it once a week, with one Tennis API request a tour, from the Tuesday after each Monday. MK wants no more than that. Anywhere a rank is shown, use `rankNow`: `ratings.rank` is only the rank at a player's last tournament.
- Fans see our ratings as "Our Elo". The official list is always called "ranking".
- "Coming up" on `/h2h` reads the stored schedule. Never spend a request on it.
- One number a row in a top ten. Anything more goes in the full list.
- `results.ts` does the counting and `lines.ts` and `h2h/compare.ts` write the talking points. A line appears only when its numbers are clear, so some pages have fewer than three, or none.
- A place on the ratings needs ten matches in the last 52 weeks. Without them a rating is out of date, as after a comeback, so the page shows the career instead.
- "Last 52 weeks" counts back from the tour's newest result, not from today.
- There is no win chance once either player has stopped. The page links to What If instead.
- They say the results are still loading (`ResultsComing`) until every season of `past_results` is loaded (`resultsTo`), because totals and head-to-heads would be wrong before that.
- Never link to them from a practice day: they include its results.
- Walkovers are listed and never counted. Team events have no titles.

## Data

- Never commit source data files or offer them for download. `/data` is ignored by git.
- MK's rule for credits, for data and photos alike: no names, licences or source lines on the pages themselves, because fans see them as noise. The footer has one fine-print line that links to `/credits`, and that page names everyone. Creative Commons licences allow this only while the page is complete and the link is on every page, so add a source or a photo there in the same change that starts to use it.
- Results and ratings come from Jeff Sackmann (CC BY-NC-SA 4.0) and TennisMyLife. Both allow non-commercial use only.
- ATP and WTA ratings are separate scales. Never compare one with the other.
- Player ids are ours: tour and Sackmann number, such as `wta-216347`. Someone who is not in Sackmann's list gets the number of the source that brought them: `atp-tml-D0Q0` from TennisMyLife or `wta-api-216` from the Tennis API. Other sources' ids go in `player_ids`.
- TenisScore is only for Daily Takes scores (`src/lib/matches/backup.ts`). The Tennis API is asked first, and TenisScore as soon as a match should be over and still has no score. MK chose this on 1 January 2027, and handles the permission. Never use it for the schedule or for anything else.
- Times are UTC. Convert them to the fan's timezone in the browser.
- Scores refresh every 45 to 60 minutes, so say when they were updated and never call them live.

## Design

MK approved the calm white page with real photos on 31 December 2026, then asked for the old look's header, its pick animation and clearer match cards on top of it. CourtCockpit inspired the space and the photos, TenisScore the calm lists, and TennisMomentum the blue header. It must not look like a copy of any of them. The first look is kept on the branch `old-look`.

**The header**

- Two rows on one blue gradient, on every page. `Header` draws the first: the name, five tabs, one small Day or Night button and the account. Keep it calm: MK took the pick count out, because it says nothing on other pages and made the header noisy. MK wants the gradient: it "gives it the look". It is the only one on the site.
- The small "Beta" tag after the name is there because MK wants every visitor to see it, as on TennisMomentum. Take it off when MK says the beta is over.
- `SubHeader` is the second. It changes with the tab and says where the fan is: the tournament, round and surface on Today, the day and tour on Matches, the tour on What If. Every page starts with one, before its `wrap`. The main choice on a page goes there (`SubNav` for links, `Choice` for buttons), not in the page. What If keeps its court and match length in the page, because they are part of the game.
- Put `data-extra` on words a phone can do without. On a phone the second row is one line on every page, so each page starts at the same height: put `data-long` on a name that may be cut short, and say anything more in the page, as Today does with "Scores updated".

**Links and actions**

MK, 1 January 2027: a bare underlined link that stands on its own is "a Claude tell", because it makes an action "look basic and easy to miss".

- Underline a link only inside a sentence. Anything that stands on its own is a pill: `PillLink`, or `Pill.module.css` on a button. The big blue and outlined buttons (`Button.module.css`) have the same round shape and the same cues.
- **An arrow to the right is an invitation, so most pills have none.** MK, 1 January 2027, after arrows had gone on every pill: "Preview here doesn't need arrow. People can see if they want but we don't need to force them". It stands only where the page leads (`onward` on `PillLink`): the rest of a list that was cut short ("See the top 100", "Older predictions", "All matches"), or the step the page asks for ("Make your pick", "Play it in What If", "Add a free account to join"), and on the main blue button when it opens a page. A side door has none: Preview on a match card, Recap beside a day, Title chances, "More on Alcaraz", a sister list, "Sign in" in the header, and the quiet button beside a main one.
- The other cues say what a tap does, not where to go: a small arrow down for more in the same place, up and to the right for another site, and the `back` mark on the way up to a list. An icon does something: share, save, close, follow. A simple reset or choice needs none. A dot is only for a status.
- A pill is as wide as its words and never stretched to fill a row. Signing in is the exception: there the button is as wide as the field.
- A title stays plain and can be tapped, with a pill under it, as in "The case for Alcaraz" and "More on Alcaraz".
- "3 more" opens the rest where it stands. It never sends the fan to another page.
- Not pills: the tabs in the header and on a page, names and lines in a list (the whole line is the link, with the small `next` mark at its end where it opens a match), the pages in the footer, and the credits page, where the links are references.

**Colour**

- **One blue.** Under the header it means a link in a sentence, the cue on a pill, the main button, or something that belongs to the fan, such as their pick, their score or their row. Nothing else is blue, except a hard court. The model and the players are navy and grey.
- Use the colours in `src/app/globals.css`, never a raw hex. `--blue` fills a button, and `--blue-text` is for text and thin lines. The names under "Older names" are only there until every page has moved.
- Court colours mark a surface: the court on the match of the day, or a small mark of plain colour beside the word. MK, 2 January 2027: no drawn court icon, "simple hardcourt blue, clay terra cotta and grass wherever you need to show court types. It is cleaner". `Icon` draws that mark for `hard`, `clay` and `grass`, in the shape of a flag. On the blue header it has a white edge, and hard is a lighter blue there (`--court-on-bar`), or it can't be seen. Never fill a panel with one. Share cards, the What If ticket and the courts in its explanation are the exceptions.
- **The court** is the one loud thing on a page, so show one at a time. Each player's usual square photo, only bigger, is in the backcourt with the ranking and head-to-head wins under it, because MK wants fans to see those while they pick. The name is in one service box and the chance in the other. On a phone the two numbers are one line under the name. No cut-out players: MK said they looked badly added.
- **A picked half of the court turns navy** (`--court-picked`), at once, and a ball drops there. Only the other side reacts to the pointer after that. In a list or a menu the chosen one is a soft blue (`--picked`): people MK showed the site to found rows of navy too strong.
- **The ball** has the colours of a real one in daylight, `--ball` and the three after it. Only balls, the points cup and the marks in the header use them. Slam trophies have their own gold and silver. MK found the old neon lime "too much like AI".
- No other gradients, and no shadows, glows or neon.
- Day is the default theme. Check Night too.

**Type and space**

- Archivo is the only typeface, at its normal width. The What If ticket is the one exception. Weight and size show what matters, not capitals or colour.
- **Type has a scale**, after the look-and-feel review of 1 January 2027. Sizes are the `--text-` names in `globals.css` (12, 13, 14, 16, 18, 20, 24, and 32 for a page title, 28 on a phone), never half pixels and never under 12. Weights are 400, 500, 600 and 700. The big names and numbers on a court and a What If ticket keep sizes of their own. `tests/type-scale.test.ts` fails for a half pixel or a fifth weight. Today's title is 24, because it shares its row with the balls and MK found 32 "a bit big" there.
- Space goes in steps of 4. Every part of a card starts on the same line: `--card-side`.
- Names come first, and details are small and grey underneath.
- Thin lines separate rows. A panel (`CourtPanel.module.css`) is for the one thing on a page that isn't a list. Never put a card inside a card.
- **Today shows one match at a time** (`DailyEight`), because MK found eight cards on one screen "too tightly done", and a page to scroll up and down bad UX. Each match is a court in a row that swipes. A new pick waits 2 seconds, which MK chose on 1 January 2027, so the fan can read what it means, then slides to the next match without a pick. Touching anything stops that, and a reason starts it again. The balls are the meter and go to any match: a ring is open, a ball is picked, a dash closed without a pick, and the line under one is the match on the screen. They are small (16px) and stand between two plain arrows, with the count before them: MK found big balls and "Back" and "Next" buttons too much, "simple left and right arrows would be enough". The row ends with `Picks`, the list of all of them. The points and "Worth arguing about" stay beside the row.
- One line says what the game is ("Pick who wins. Underdogs earn more. Beat CourtTake AI."). MK asked for "CourtTake AI" there on 2 January 2027, because it "has the better marketing pitch", and then for the one name everywhere. It stands right under the title, as dark as the title, because MK found it in grey between the title and the match "caught between like an irrelevant tag line". The matches after the match of the day come in the order they start (`inOrder`). MK said yes to both after the UX review. A match's place in `daily_eight` doesn't change, because share links count by it.
- A whole match fits on a laptop's screen (1440 by 800). Measure it before you add a line, and keep the space above the match: MK found it "congested" when it was given up to fit more in.
- The row of matches stays out of sight until it stands at the first match that needs a pick, so nobody sees a finished match and then a jump. On a phone a pick brings its answer into view above the bottom bar.
- Never tell a fan they are behind before they have made a pick, and never say the takes are in while matches closed without one: `picksTitle` counts them. A finished court says who CourtTake AI had (`modelCall`), and "Won" and "Lost" stand where the rings were, so a closed match never has an empty box.
- The strip on a card is written as on an order of play, with dots between: "ATP · Best of 5 sets", then the tournament and round on a real day. "Match of the day" comes first on the first card. MK asked for the wording tournament sheets use. "5 sets" alone would say how long the match was, so it is "Best of 5 sets".
- **The side column says what the points are for.** MK: "Okay I get some points, so what?", and "we need to figure out how everything is connected and show it to user as well". Under the day's score, "Where your points go" (`Onward`) has two lines that are links: the week's leaderboard and the Track Record, with the fan's own week and streak once they have them (`Standing`). So the page reads from a pick, to what it earns, to the day's score, to the week. Title chances are one block of their own (`TitleRace`), with the two cups when the tournament is a slam, and never a line in "Worth arguing about": MK found it didn't fit there.
- **A match to pick is one card** (`MatchCard`): what it is on top, the court, then `TakePanel`. MK, 2 January 2027: "Use left side for explanations, to tell users what to do. While the right side numbers can be written better", and "numbers are too big while rest is too small". So the left has a title and one sentence, which say what to do before a pick ("Pick who wins") and what the pick means after it, then when picks close, and once the fan gave a reason the two reasons stand there instead, in the same rows as the points. The right has what a right pick on each player earns, at 20px, and the fan's pick is marked there in blue. A line along the bottom, as wide as the card, has CourtTake AI's sentence, or the question "Why Tauson?" while the fan chooses. Keep that space for the answer, and put facts about a player on the court. The panel is there before a pick too, at the same height, so nothing moves on a tap. **Same height never means a gap**: MK, 2 January 2027, "Again why that white space? You can distribute this information better?" So give each state enough to fill it, and look at the state with the least in it. Nothing about a match goes outside its card.
- Lists are calm: two players stacked, each with a photo, and the number on the right. Use tight single lines, as in "Other matches", only where a fan compares many rows, such as rankings.
- Design for a 390px phone first. Tap targets are at least 44px.

**Shared parts, all in `src/components`**

| Part | Use it for |
| --- | --- |
| `PlayerRow` | One player in a match: photo, name, detail and number |
| `MatchCard`, `TakePanel` | A match to pick, and under the court what to do or what the pick means, with what each side earns |
| `Trophy` | A slam's cup, 28px at most, beside the slam's name |
| `FeaturedMatch` | That card for one match. Show one at a time |
| `Court` | The court itself, for `FeaturedMatch` and the final of My Draw. It stands upright when it has less than 520px |
| `SubHeader`, `SubNav`, `Choice` | The second row of the header |
| `Icon` | The site's own icons |
| `Flag` | A player's flag. Plain for players who compete as neutrals. Say the country in words nearby |
| `PlayerPhoto`, `PhotoPair` | A small face, or two big photos. Initials stand in where we have no photo |
| `ReasonChoices`, `TwoReasons`, `PickProblem` | In `TakePanel`: the question why, the fan's reason over CourtTake AI's, and why a pick was undone |
| `ChanceBar` | Two win chances as one line |
| `Compare` | Two players' numbers facing each other |
| `Ball`, `Ring`, `Mark` | Picked, not picked, and right or wrong |
| `ScorePanel` | Two scores facing each other, the fan's in blue |
| `ShareDialog` | The button that opens the share card |
| `Button.module.css` | The main button, and the quiet one beside it |
| `PillLink`, `PillOut`, `PillBack`, `Pill.module.css` | Any smaller action that stands on its own. `PillLink` has an arrow only with `onward`. `PillBack` is the way up from a page to its list, over the title |

**Photos**

- They come only from Wikimedia Commons, with the licence checked. Crop them and change nothing else: no retouching, no new background, no AI faces.
- To add one, put `<player id>-small.jpg` (240 by 240) and `<player id>-large.jpg` (1200 by 960, or 600 by 480 if the original is small) in `public/players`, and its credit in `src/data/photos.json`. `/credits` reads that file. The page a photo is on carries no credit.
- After adding or swapping a photo, run `python3 scripts/find-faces.py`, which finds the face for What If, and look at it there. A test fails for a photo without its face. If the script can't find it, write the three numbers into `src/data/faces.json` by hand.

**Icons**

- One set, drawn for this site in `Icon.tsx`: a 24 grid, one line weight, round ends. Draw a new one the same way, and never mix in another set. The moon and sun of the theme button are in it too. A tab's icon is a thing a fan knows, standing upright: the racket for Matches has a ball beside it, because a bare racket at 20px was read as a magnifying glass.
- **Colour only where it says something**, agreed with MK on 31 December 2026: a surface's own colour, a green tick, an orange flame for a Hot Take, ball yellow in the points cup, and gold and silver for slam trophies. Every other icon takes the colour of its words. "No need to overdo it."
- Keep them small: 18 to 22px beside a line of text, with no circle behind. MK found 40px "too big".
- An icon needs a job: a tab, a surface, the kind of take, the points, or a reason. It always stands beside its words. No emoji.

**Words and marks**

- Talking points are takes, in a full sentence, not a big number with a label.
- A right pick gets a green tick and a wrong one a grey cross. No red: a column of it reads as a telling-off.
- Never: hero banners, badges, rows of pills that only label things, sparkle icons, decoration without a job.

## Working in the repo

- Each feature gets its own folder in `src/app` and `src/lib`. Put a part in `src/components` once two pages use it.
- Add a page to `src/lib/nav.ts` when it exists, not before. There are five and the phone's bottom bar has no room for a sixth, so anything else goes in the second row of one of them. My Takes and the leaderboard are under Track Record, and the followed players under Players.
- Pick buttons read and change picks only through `src/lib/takes.ts`, so every page shows the same picks. `Court` draws them.
- Save a pick with `savePick` and read them with `src/lib/takes/server.ts`. Never store results or points: `settle` in `src/lib/scoring.ts` works them out.
- A fan can give a reason for a pick, chosen from `REASONS` in `src/lib/takes/reasons.ts`. There is no free text, so there is nothing to moderate. Changing the side clears it. `FanReasons` shows each side's reasons once picks lock and 20 fans gave one.
- **A reason pays off at once.** MK, 1 January 2027: "add a reason - does this have any relevance?" So `PickReason` shows all six as pills after a pick, one tap each, in the place of CourtTake AI's sentence. The tap brings that sentence back and sets the two reasons one over the other: "You: Serve for Tauson", "CourtTake AI: Form for Mboko". A mouse over the choices stops the slide to the next match.
- CourtTake AI's side of that comes from `saysOf` in `src/lib/preview/says.ts`: the stored facts behind the line on the page that favour its pick. When there are none it "goes by the ratings". Never guess a reason. A new sentence in `whyOf` that is about the court needs its pattern there.
- Track Record says how often a fan is right with each reason (`provenReasons`), from five results each. Like the rest of that page it counts the Daily Takes only. Each line of "Where you stand out" has the icon of what it is about, the same one a fan knows from Today or the tabs: the flame, the points cup, the reason, the racket. MK: "add the right icons that are simple and easy to follow".
- `currentFan` in `src/lib/account/session.ts` says who is visiting. A guest is a user made at the first pick, What If call or follow, and `moveGuest` moves them into an account.
- Following puts a player's matches first, and never changes the Daily Takes. `src/lib/follows/board.ts` picks their matches out of `loadBoard`, for My players, Matches and the line on Today. It reads stored matches only.
- `getToday` in `src/lib/today.ts` is the one place the Today page gets its matches. It gives a real day when there is one, however short, and the practice day otherwise. `withWins` adds the head-to-head wins from before each match, and leaves them out until every season of `past_results` is in.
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
