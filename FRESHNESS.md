# Ranking freshness

Scheduled collection runs at 01:00, 09:00 and 15:00 America/New_York. Paired UTC cron slots and a timezone gate handle daylight saving; GitHub may delay scheduled jobs. Push and manual runs also collect and deploy.

Ranking headers show the source's publication/data-through date when verified, otherwise the older imported snapshot date. Date-only sources intentionally omit a time. Details separately show the last attempted check in Eastern time. A failed import preserves ranks and publication dates. Daily snapshots older than 48 hours and weekly polls older than eight days are marked stale. Successful collection without a verified publication timestamp is labeled Date unverified.

NET comes directly from NCAA.com. The importer validates the season, publication date, published rank sequence and exact normalized school names. Every published school must match uniquely; if the NCAA omits a small number of schools, those remain unranked rather than receiving invented values. NET remains visible as a comparison column and opt-in composite input, because it measures resume rather than predictive strength.

Massey is still a manual snapshot and is explicitly labeled. Torvik HTTP access failures are surfaced; the collector does not bypass source restrictions. Live scoreboard polling is 90 seconds while games are live and the tab is visible, otherwise five minutes, with pause and manual refresh controls.
