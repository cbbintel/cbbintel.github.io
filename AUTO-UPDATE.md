# Automatic basketball website updates

After merging this change:
1. Open Settings > Pages. Set Build and deployment > Source to GitHub Actions.
2. Open Actions > Refresh basketball data and publish > Run workflow (main).
3. Wait for both refresh and deploy jobs to turn green.

Schedule: daily at 11:30 UTC (6:30 AM Eastern standard time, 7:30 AM Eastern daylight time). GitHub may delay scheduled jobs. Your computer can be off. Public repositories may have schedules disabled after 60 days without repository activity; Actions shows whether a workflow is disabled.

The first run is required to verify the sources from GitHub's servers. Sources may block cloud requests. If schedule collection or identity validation fails, no new website data is committed or deployed. Failed ranking sources keep their existing values and dates; logs identify retained sources. Profiles may retain source-dated cached portions or show errors when ESPN fields fail.

The site currently uses the 2026–27 season from its published schedule data; changing season is a separate migration. The collectors require complete KenPom identity matching. A cloud block at KenPom will fail safely instead of publishing an incomplete schedule.

No passwords or personal access tokens are needed: the workflow uses GitHub's repository-scoped token. Collection code is under automation/. Only existing website HTML, JS and CSS are included in the Pages artifact. Generated data is committed explicitly; collectors, caches and local files are not published as website assets.

Use GitHub Desktop > Fetch origin / Pull origin to bring bot-generated commits to your PC before pushing local edits.
