# cbb-intelligence
National College Basketball Intelligence — Rankings, Schedules, Team Statistics and Analytics

## CBB Intel 2.2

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
