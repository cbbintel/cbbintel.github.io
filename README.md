# OmniStats AI
Basketball analytics on [omnistatsai.com](https://omnistatsai.com) — rankings, schedules, scores, team and player statistics.

### External source slide-over

Ordinary external HTTP(S) link clicks open a responsive source drawer over the current page. Close, Escape and browser Back return to the preserved workspace, with keyboard focus restored. Ctrl/Cmd-click, explicit downloads and internal navigation retain normal behavior. ESPN men's basketball box score, Gamecast and matchup links use the public summary feed to show status, scores, player box scores and team totals directly, with manual refresh and failure recovery. Other HTTPS pages use a sandboxed iframe with a persistent Open original (new tab) option. Some publishers block embedding or sign-in within frames; those restrictions cannot be bypassed, and browser security prevents reliably detecting every blocked frame. HTTP-only pages use the fallback instead of a mixed-content frame. No third-party article text is scraped or republished; collectors and API secrets are unchanged.

## OmniStats AI 2.2

Includes sortable disagreement and analytical tables; shared schedule rank source, played/remaining, date and conference filters; shareable schedule links; conference-versus-conference records; summary CSV exports; compact comparisons; expanded team overviews; roster height/weight; collected ranking histories; live ESPN score cards with favorites and pause/refresh; current NBA alumni with season salary coverage; and optional CBBD recruiting and draft supplements.

### Data and setup

- Store the CBBD key in repository Settings → Secrets and variables → Actions → New repository secret, named `CBBD_API_KEY`. Never add it to JavaScript, repository files or a GitHub variable. The existing daily workflow consumes it server-side. Three supplement requests are cached for 24 hours; they share the account quota with CFBD. Missing keys or failed supplement requests preserve previous snapshots and do not stop core collection.
- Live scores use the public ESPN scoreboard, refreshing every 30 seconds while games are in progress, otherwise every five minutes. Hidden tabs stop polling; users can pause. Provider failure retains the previous display with a stale warning. The local season-results table remains separate. Live Top 25 uses ESPN's scoreboard ranking, not a KenPom filter.
- Ranking history starts with the actual available snapshot and accumulates after successful collection. There is no fabricated backfill. The historical default composite uses equal weights among fully covered KP/BT/BPI/EM/Massey sources, requiring two; it is separate from visitor-customized composite weights. Unknown source publication dates remain unknown.
- Conference pair records count completed matchups once, excluding unknown conference identities. Without event IDs the fallback identity is date plus team pairing. Conference affiliations come from the current season roster, not historical realignment reconstruction. Schedule strength remains average opponent rank, not adjusted SOS. Explicitly named KenPom columns and conference summaries retain KenPom; shared rank metrics and opponent filters use the chosen source.
- The collector now preserves verified event IDs in a separate map for box-score links. Older snapshots without IDs retain unlinked result text until collection supplies an ID.
- NBA alumni cover all 30 successfully collected team rosters. Only the provider's listed college receives attribution; transfer history is not reconstructed. Salary sums include available current-season contracts only and are not career earnings or franchise payroll. G League and overseas data are not covered.
- School-history/enrollment facts are currently reviewed for Duke and UNC only. Each value has a source and reporting period; missing schools are labeled unavailable. Sweet 16 definitions differ between school record books and must not be silently compared.
- CBBD recruiting and draft views are implemented but require the first authenticated collection to validate account access and current-year coverage. Exact school-name matches avoid guessing incompatible provider IDs. Historical draft teams are not presented as current professional teams.

### Remaining backlog

Broader verified school facts, G League/overseas rosters, reliable historical ranking backfill, an independently sourced adjusted SOS, richer venue percentages and records, dark mode, and more extensive historical school matching remain follow-up work. The prior merged collectors and 2.1 shell are retained.

### Validation

`npm test` covers desktop/laptop/mobile widths, keyboard navigation, accessibility, filters, downloads, table preferences, source-consistent metrics, unique conference records, scoreboard failure handling, and comparison fit. `python -m unittest discover -s tests -p test_collectors.py` checks history preservation/composite ties and secret-free cached behavior. Core collection still rejects incomplete schedule refreshes before replacing the existing data files.


### Queued directory and scoreboard improvements

Directory sorting now uses all filtered records before pagination, resets to the first page on sort, and preserves the order on subsequent pages. Players support source-provided class/position filters and sortable regular-season minutes, starts, games, rebounds, assists, blocks, turnovers and three-point totals/percentage. Zero three-point attempts display an unavailable percentage.

The scoreboard prefixes school names with the collected KenPom rank (distinct from the ESPN Top 25 filter) and uses compact, labeled checkboxes. Conference matchups orient every row and aggregate win percentage to the selected conference; each completed interconference game counts once.

Historical HS composite recruiting ranks/stars come from CBBD, cached weekly with one additional request. The retained window is the nine recruiting classes preceding the season-ending year. Current players are matched only when the normalized full name is unique in both sources and the original commitment school matches the current school name or its existing KenPom alias. Transfers, unmatched aliases and ambiguous records are left unavailable. No cross-provider athlete IDs are assumed equivalent. Incoming recruits remain a separate dataset.

### Navigation and comparison personnel

Teams and Players have separate global navigation entries, including the correct active state on individual profiles. Duplicate directory shortcuts have been removed from filter rows. Favorites uses the same compact labeled checkbox as live scores.

Comparison cards expand/collapse together and retain that state when selected teams change. Historical 5-, 4-, and 3-star counts use the current ESPN roster, including players without collected statistics, and disclose CBBD match coverage and unknowns. Zero means zero among matched ratings; no coverage displays a dash.

`draft-projections.js` is a reviewed 2027 snapshot checked December 6, 2026, not an automatic collector. Sources: ESPN's Jeremy Woo (December 3, two rounds), Sam Vecenie with Adam Finkelstein on Game Theory (November 24, round 1 only), and Bleacher Report's Jonathan Wasserman (November 17, two rounds). The current ESPN byline is Woo, not Givony. Source links and publication dates live in the data file and expanded comparison cards. No scouting prose is copied.

The card counts current roster players with verified positions in at least two sources; single-source matches appear separately. Each source has equal weight in the mean of listed positions. Missing picks are never assigned zero or an invented penalty rank. Game Theory's three abbreviated chapter names (Branch, Ngongba, Ekezie) are left unverified until identity confirmation; international prospects are outside this college view. Roster joins require unique full names and matching schools. The source age limit is 60 days; future dates, wrong seasons and insufficient source coverage display unavailable. This is mock-draft agreement, not a probability or guarantee of turning pro. Refresh by reviewing each source's latest published mock, replacing its whole covered board (do not retain old second-round picks when a new edition covers only round 1), and updating dates, depth and cache versions.

Comparison star pills open a team slide-over containing all five-, four- and three-star roster groups with verified historical ranks. Draft Round 1/2 pills open both consensus groups with individual source picks and a separate single-source watchlist. Round classification uses the unrounded mean listed pick (<=30 for round 1, >30 for round 2); fractional means are displayed, not converted into an invented exact draft slot. Both panels preserve the comparison and restore focus on close.

The Scores page uses a seven-day date strip and calendar, defaults to today in America/New_York, and displays an Eastern-time clock plus the next-refresh countdown. Game totals reflect all active live-score filters. Top 25 filtering can use the collected KenPom ranks or ESPN scoreboard ranks. Cards show provider-supplied logos, records, broadcasts, venue and odds/provider when available, with internal roster/stats/schedule tab links. Date changes abort old requests; failed dates remain unavailable, and a failed refresh on the same date labels retained results stale. Automatic updates pause in hidden tabs and follow the existing 30-second live / five-minute otherwise cadence. No additional collector requests or secrets are introduced.
