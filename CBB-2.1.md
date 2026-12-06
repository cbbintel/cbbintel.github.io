# CBB Intel 2.1

This release extends merged PR #1 instead of replacing its schedule workspace. It follows the Website Usability Audit and the supplied wireframe description: a fixed navy bar with basketball branding, horizontal global navigation and search, a collapsible contextual contents rail, compact filters, six schedule/ranking summary cards and full-width tables.

## Delivered

- Global Rankings, Schedules, Scores, Teams, Conferences and Compare links; keyboard-accessible school/player search. The player snapshot loads on demand, and school results remain usable if it fails.
- Contextual contents navigation with tab selection, saved page tabs, URL hashes, mobile navigation and Escape handling.
- Team tabs for Overview, Schedule, Roster, Statistics (including minutes by class), Rankings and School Information (including arena). Six headline KPIs retain additional metrics in a disclosure. Direct Compare and All Teams navigation.
- Player tabs for Overview, Career Seasons and Season/Game Logs. Back to Team is visible, with team inference from the current collected roster when the URL omits the team. Selecting a career season opens its details tab.
- Comparison tabs for Side by Side, Matchup Forecast, Common Opponents and Series History. Selected schools remain outside the panels. Three/four-team selections explicitly explain why pair-only views are unavailable.
- Rankings and Ranking Disagreement tabs, configurable columns, saved density and frozen rank/team columns. Existing composite weights and ranking calculations are unchanged.
- Table density/column preferences on profile and directory tables, with keyboard sorting controls for existing sortable headers. Identity columns stay visible. Existing exports retain their full fields regardless of display preferences.
- School and player directories, conference/search filters and 100-row pagination. Favorite schools are stored in this browser, with a favorites-only directory filter.
- Schedule Strength, Venue Analysis and Conference Analysis tabs follow the existing global schedule filters. Strength supports five computer ranking sources, reports rank coverage and sorts by mean opponent rank. Missing ranks remain missing. These are descriptive snapshot summaries, not an adjusted SOS model.
- Scores page shows completed collected regular-season results, filters by date/conference/search, and combines duplicate team perspectives by date and pairing. It is explicitly not a live scoreboard; result/venue use the first listed team's perspective.
- Conference directory reports team-game counts, explicit nonconference wins/losses, opponent KenPom averages and rank coverage. Conference games contribute both team perspectives to counts; repeated opponents contribute per matchup.
- Methodology drawers, valid head/body structure, stylesheets inside the head, and improved inline-link and Back to Team contrast. Removed three broken public audit JSON links in favor of an accurate availability note and the existing coverage/inspection tools.

## Validation

Eight Playwright groups pass using real checked-in data with external services blocked. Coverage includes:

- All ten page entry points and desktop/laptop/mobile widths from 320 to 1920px.
- WCAG A/AA automated checks on the schedule workspace and eight page types; keyboard tabs, drawer focus, columns, density, navigation and saved preferences.
- Schedule filtering against raw source rows, sorting, KPI/team drill-downs and both CSV downloads.
- Ranking filters, weights, disagreement arithmetic, column persistence across rerenders and frozen rank/team positioning.
- School/player search, directories, saved favorites, player-to-team return navigation (including URLs without a team), and roster filtering.
- Strength/venue results against source rows, plus scoreboard filtering.

Additional source checks confirmed one html/head/body per page, balanced document elements, styles in the head, valid inline JavaScript, and byte-identical schedule inline calculations/exports versus main. Collectors, five checked-in data assets, ranking calculations and existing workflows are unchanged.

Run `npm ci`, `npx playwright install chromium`, then `npm test`. The default test server refuses to silently reuse another preview. For an explicitly managed server, set `CBB_TEST_URL`; `CBB_SCREENSHOTS` optionally saves four review images. External live career/history requests are preserved but their upstream availability is not guaranteed by offline tests. Automated checks do not replace comprehensive assistive-technology review.

## Deployment audit

At implementation start, main was `84c83f984597a865f80c06091f457946dc5c41e2`, following merged PR #1 (`c5f3b27a91f2c7323d8a287aea6ff719f5963445`). The refresh-and-publish run [47613793113](https://github.com/cbbintel/cbbintel.github.io/actions/runs/47613793113) succeeded. The live browser visibly showed the 2.0 tabbed schedule workspace, resolving the prior audit's deployment uncertainty.

The existing publishing workflow copies root `*.html`, `*.js` and `*.css`, so all new runtime assets are included without changing collectors or workflow permissions. It deploys main after refresh; this development branch does not change the live site. The PR's interface workflow must pass before merge. Detailed audit JSON files are still not copied from collector staging to the public artifact; the UI no longer advertises unavailable downloads.

## Deferred

- Ranking movement/history charts and team Trends: no persisted multi-snapshot rank history was added. Existing player-career and head-to-head history retrieval remain available.
- Adjusted schedule strength, historical rank-at-game-time analysis, date-range strength filters and confidence models: this release exposes transparent current-snapshot means and coverage only.
- Dark/light theme switching; school-color profile headers and navy/orange application branding are retained.
- Player comparisons, qualified national player leaderboards, live scores, favorite notifications/cross-device synchronization and ledger virtualization.
- Further splitting the large existing team-profile/player data bundles. Player search is lazy-loaded, but profile pages retain their existing data loading contracts.
- Expanded column controls for the new schedule analytical tables; existing national/ledger controls remain intact, and analytical tables inherit schedule density.
