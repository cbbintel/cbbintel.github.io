# Team and player statistics upgrade

## Install and publish once

Run Install-Player-Upgrade.ps1 from the extracted package. The default target is C:\Projects\CBB Projects\Basketball\GitHub-Public. It checks the repository identity and creates a backup outside the repo. Existing schedule, ranking and team-profile data are not replaced. Existing player data are retained; when absent, a clearly labeled three-team starter dataset is added.

GitHub Desktop: Fetch/Pull first if available, then commit the new files and Push origin. The existing daily-refresh workflow runs on that push. Its new player collector visits the season roster athlete IDs with bounded concurrency; this first nationwide run may take substantially longer than previous updates. Timeout is raised to 90 minutes. Subsequent mornings use the same existing schedule. No new secret/token is required.

## Features

- Team points/game, points allowed/game and margin with competition ranks across the full published D-I field; source snapshot and population are displayed.
- Class-minutes doughnut with exact loaded minutes, percentages, unknown class and missing-data coverage.
- Player roster filters, sortable major stats, games played/started, totals/per-game/per40 views, five likely starters and three key contributors with explained heuristics.
- Player pages: current KPI cards and available ESPN provider ranks, school-tagged career seasons, year details and verified game logs/box-score links.
- Browser live refresh is optional. GitHub-collected player statistics work without live browser requests; career histories/game logs still require access to ESPN. Visible errors preserve available current statistics.

## Limitations and validation

Player rankings are explicitly ESPN provider ranks; NCAA eligibility/population has not been independently verified. App display minimum is 3 GP and 10 MPG; this does not recalculate ESPN rank values. Historical exact minutes are not estimated from rounded MPG. Per40 remains unavailable until exact minutes are present. GS, GP and shooting percentages do not scale.

Tests cover arithmetic, zero-minute guards, role selection, class shares, tied national team ranks, transfer/career school rows, identity/season verification, filters and real Duke player/game fixtures. Visual browser QA and first full GitHub run have not been verified. See SOURCE-BACKLOG.md for follow-up work.
