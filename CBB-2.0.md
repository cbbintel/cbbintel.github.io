# CBB Intel 2.0 workspace

The schedules page now opens on the national table. Shared navigation connects the existing rankings, schedules and head-to-head pages; team and player profiles retain their existing content and school branding.

## Interface

- A 48px app bar and 196px navigation rail, collapsible to 48px; mobile navigation opens from the menu button.
- National schedules, Compare teams, Game ledger and All metrics tabs. Arrow keys, Home and End move between tabs.
- Shared sticky filters; mobile keeps Team and Period visible and puts additional filters behind More filters. Active filter chips remove individual filters.
- Six compact KPI buttons open the existing game detail dialog. The small arrow beside a national-table team opens its schedule details; its name still links to the full team profile.
- Independent scrolling tables with frozen headers and team identity columns, keyboard-operable sorting and announced sort direction.
- Column visibility per table and Compact, Comfortable and Expanded density. CSV exports keep the original complete column sets, regardless of visible columns.
- A Data health drawer retains source timestamps, coverage, collection warnings and methodology.
- Browser-local saved tab, filters, comparison teams, radius, density, column choices and navigation width. Storage failures are nonfatal.
- Navy/slate/orange design tokens; Inter and Barlow Condensed with local font fallbacks.

## Data and deployment

Existing collectors, data files, calculations, school picker, profile links and CSV formats are preserved. One existing sort defect is corrected: dates compare as full date strings rather than parsing only the year. No new analytics or inferred rankings were introduced.

The existing daily refresh / Pages workflow is unchanged. Its root `*.html`, `*.js`, `*.css` packaging includes the new runtime assets automatically. `playwright.config.cjs`, tests and dependencies are not included in that artifact. The separate interface-check workflow runs on pull requests and does not refresh data or deploy.

## Validation

Run `npm ci`, `npx playwright install chromium`, then `npm test` (Python must be on PATH).

The test suite checks data loading, filtering, date sorting, both download actions, KPI/team drill-downs, tab keyboard navigation, preferences after reload, column visibility, density, drawer focus, frozen columns/headers, 320–1920px viewport fit and shared navigation on all six entry points. It includes an automated WCAG A/AA check of the selected-team national workspace. External services are blocked in repeatable tests so local collected data is the source of truth.

Implementation validation also compared ten filter scenarios and both CSV contents against the original page. CSV ledger membership and columns match; ordering can differ because of the date-sort correction. Live and local desktop/mobile pages were rendered for visual review.

## Deliberate limits

- New analytics, favorite teams, URL-shareable views and a theme switch are deferred.
- Large ledgers still render the existing full result set; pagination/virtualization is a separate follow-up.
- External logos/fonts and live profile requests depend on their upstream services. Core schedule analysis uses the checked-in data.
- Existing audit JSON links depend on artifacts that the current publishing workflow does not include. The drawer preserves those links and the existing coverage information; publishing audit artifacts is a separate collector/deployment change.
- Automated accessibility checks supplement, rather than replace, full assistive-technology testing.
