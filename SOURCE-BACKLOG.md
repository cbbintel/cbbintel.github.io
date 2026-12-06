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
