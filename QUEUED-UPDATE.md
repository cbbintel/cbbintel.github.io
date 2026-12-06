# Queued website improvements

## Apply once

1. In GitHub Desktop, Fetch origin / Pull origin first so automated data commits are present locally.
2. Run Install-Queued-Update.ps1 from the extracted ZIP. The default repository is C:\Projects\CBB Projects\Basketball\GitHub-Public.
3. Commit the changes as “Apply queued website improvements”, then Push origin.
4. Wait for the existing refresh and deploy jobs to finish, then reload the website with Ctrl+Shift+R.

The installer backs up replaced files outside the repository. Existing schedule-data.js, ranking-data.js, team-profiles.js and player-data.js are excluded from the package. The initial arena dataset has names for 365 teams; existing newer arena data is retained. The daily workflow updates venue-data.js using the schedule cache without additional network requests.

## Implemented

- Rankings is the root index.html landing page; Schedules & Comparison is schedules.html, second in navigation. rankings.html remains a working alias for old links.
- Dedicated head-to-head.html supports two, three or four different schools with accessible searchable selectors, comparison positions, category leaders and available-field ranks.
- Exactly two teams unlock descriptive score forecasts, court choice, configurable assumed home edge, ranking agreement and common opponents. Raw efficiency/pace is used only when profile and schedule game counts match and a field baseline is available; otherwise a clearly labeled scoring-average fallback is used.
- Series matrix and detailed history support selected season ranges, last 5/10/20/all available meetings, scores, average points/allowed/margin, average winning margins, streaks, home/away/neutral/postseason records and box-score links. Histories load on demand to avoid silently issuing large batches of older-season requests.
- Team headers stick during scrolling and use school primary/secondary colors, with contrast-safe text fallback.
- Arena information has explicit source links and seating capacity when verified. Most capacities remain unverified; NC State's renovation makes a stale number especially misleading.
- Class sorting is freshman through graduate, reversed correctly for descending, with unknown always last.

## Limits and validation

No calibrated win probability or confidence interval is provided; the forecast is an explained heuristic. Adjusted offensive and defensive ratings are left unavailable because the current files import rank positions rather than those full rating values. Other source gaps are tracked in SOURCE-BACKLOG.md.

Tests cover calculation rules, semantic sorting, school-picker keyboard interactions, duplicate-school exclusion, score/home/swap guards, two/four-team UI, history identity and coverage handling, arena/color behavior, HTML assets, navigation and automation output references. Visual browser review and the first deployed run of this package remain unverified.

A background metadata collector was rejected by automatic approval review after unrelated Visual Studio telemetry was detected. It was abandoned. The shipped arena builder is an offline parser of the existing validated ESPN schedule cache and does not add new network collection.
