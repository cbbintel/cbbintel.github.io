# Source and enhancement backlog

Keep this list with the repository; do not silently replace missing values with zero.

| Priority | Item | Current approach / next step |
|---|---|---|
| High | NCAA-qualified player national rankings | ESPN core feed exposes rank fields, but eligibility and population are undocumented. Label these ESPN provider ranks, not NCAA official ranks. Investigate NCAA official leader exports. |
| High | Recent starting lineups | Current season games started + minutes estimate five starters. Obtain verified recent box-score starter flags before calling these recent-start predictions. Injuries are not modeled. |
| High | Source-date consistency | Retrieval time is available; many ESPN player feeds lack a games-through date. Show retrieval dates and coverage, never infer freshness from retrieval alone. |
| High | Transfer / duplicate identity audits | Match by ESPN athlete ID. Career season rows retain their team labels; compare with official rosters for ambiguous transfers or same-name players. |
| Medium | Historical game-log coverage | Fetch requested season on demand, verify returned season, and show source errors. Prior schools/years can be missing from ESPN. |
| Medium | Class labels | Use roster-reported class, including graduate and unknown. Do not guess academic class from years played. |
| Medium | Postseason totals | Current collector covers regular season. Keep player feed and schedule scope explicit; investigate postseason merge before tournament play. |
| Medium | Player collection cost | One core statistics request per roster athlete; bounded workers, cached fallback with original timestamps, daily cloud job. Review run duration and provider errors. |
| Medium | Sports Reference / official schools | Potential career and season verification sources; public Sports Reference automated requests previously returned 403. Do not bypass access restrictions. |
| Later | Injury / availability feed | Add a reliable dated source before availability affects starter estimates. |
| Later | Key-player formula refinement | Initial indicator uses minutes and production; validate against team context. This is an explained heuristic, not a scouting rating. |

## Verified in this implementation

- ESPN core regular-season player endpoint provides exact total minutes, games started, major season totals and provider rank fields.
- ESPN common player stats endpoint supplies school-tagged career seasons; gamelog verifies requested season and includes event metadata/box-score IDs.
- Initial local sample: Duke, North Carolina and NC State, 43 of 45 players returned. Athlete IDs 5341547 and 5341040 returned HTTP 404. Preserve these as unknown, not zero.
- National aggregate endpoints tested during research were unavailable; use bounded per-athlete collection rather than invent a bulk-feed dependency.
- Team points ranks are calculated from the full published D-I schedule field, with tied competition ranking. They are not official NCAA tables.
- Starter heuristic uses season GS and MPG, not recent starts. Recent-start feed remains open work.
- Tests verify logic and real ESPN fixtures. A native browser visual review and the first nationwide GitHub player-collection run remain to be verified.



## Queued UI update: implemented

- Class sorting follows Freshman, Sophomore, Junior, Senior, Graduate; unknown remains last in both directions. Redshirt class labels are normalized.
- Computer Rankings is the root landing page; Schedules & Comparison is the second navigation page. Old rankings.html remains a working alias.
- Team headers remain sticky, with school primary color and secondary text. Contrast falls back to black/white where needed.
- Home arenas are derived offline from the validated home-game schedule cache. All 365 cached teams had a primary home-arena name. Additional home venues are retained in venue-data.js.
- Searchable, keyboard-accessible school selectors are used for the dedicated 2–4-team Head-to-Head page and existing schedule comparison.
- Head-to-Head compares selected-team positions and available-field ranks; exactly two teams enables descriptive score forecasts and common opponents.
- Series history has a 2–4-team pairing matrix, verified season range, last 5/10/20 filters, court/postseason records, streak and scored/allowed averages. No all-time claims.

## Remaining source work

| Priority | Item | Status / next step |
|---|---|---|
| High | Basketball seating capacities for the full field | Arena names are available; exact capacity is verified only for Duke and UNC in this package. Keep other capacities unverified. Confirm official school/venue pages, accounting for renovations and basketball configurations. |
| High | Lenovo Center current capacity | Renovation changed the configuration for 2026–27. NC State announcement is linked; exact new capacity remains unverified. |
| High | Adjusted offensive/defensive efficiency inputs | Existing published files contain ranks, not the full adjusted rating values. Show unavailable instead of presenting raw efficiency as adjusted. Add a validated complete-field metric import. |
| High | Forecast historical testing and probabilities | Current forecast uses raw efficiency/pace where game counts align, otherwise scoring averages, with a configurable 3-point assumed home edge. No calibrated probability or confidence interval yet. Backtest with past-only inputs before adding these. |
| Medium | Older series completeness | ESPN can omit seasons or return no events. Label verified year coverage, preserve errors, and cross-check school series archives before adding lifetime records. |
| Medium | Arena collection runtime | A separate background metadata collection was blocked by automatic approval review after unrelated Visual Studio telemetry was detected. That path was abandoned. The implemented venue builder uses existing schedule files offline and makes no new network requests. |
| Medium | Large team-profile payload | Consider per-team shards to reduce 34 MB profile downloads for mobile comparisons and team pages. |
| Later | Actions runtime maintenance | Upgrade deprecated action runtimes after checking official compatible action versions. Existing warning does not prevent the current workflow. |

## Validation of this package

Logic tests cover class order, searchable picker keyboard/no-match/exclusion behavior, tied selected-team ranks, home-court/swap/low-sample forecast guards, historical season/postseason identity and missing-score guards, source-date cache sharing, real-data comparison UI, sourced capacity cards, navigation and asset references. Native browser visual review and first published run remain to be verified after installation.
