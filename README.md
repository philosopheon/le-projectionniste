<p align="center">
  <img src="assets/le-projectionniste-logo.png" alt="Le Projectionniste logo" width="240">
</p>

<h1 align="center">Le Projectionniste</h1>

<p align="center">
  An editorial Discord automation bot for curated films, series, returning seasons, weekly episodes, and streaming documentaries.
</p>

<p align="center">
  <a href="https://github.com/philosopheon/le-projectionniste/actions/workflows/test.yml"><img src="https://github.com/philosopheon/le-projectionniste/actions/workflows/test.yml/badge.svg" alt="Tests"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-c8a45d" alt="MIT License"></a>
  <img src="https://img.shields.io/badge/node-%3E%3D20-43853d" alt="Node.js 20 or newer">
</p>

<p align="center">
  <a href="README.ro.md">Documentație în limba română</a>
</p>

## About

Le Projectionniste is a private, non-commercial Discord film-and-television curation bot created for **Les Cinephiles**, an independent film society.

Each week, the bot monitors theatrical release calendars across multiple international markets and identifies brand-new streaming series, new seasons, weekly episodes of returning series, and documentary premieres available by subscription in a configured country. It publishes separate curated sections directly to Discord. Rather than listing every available title, it applies editorial ranking based on release reach, platform availability, popularity, metadata completeness, trailers, and existing ratings.

Version 0.6.0 separates the weekly Discord publication from a daily mobile catalog. The bot still publishes its editorial selection to Discord once per week, while the mobile catalog searches for fresh films, series, seasons, episodes, and documentaries every day without sending another Discord message. Long-form entries are retained for 90 days and episodes for 28 days by default. Discord message IDs, the webhook, and API keys are never returned.

Le Projectionniste uses a restricted Discord webhook. It is not a traditional Discord bot account, does not require Administrator permissions, and cannot access private conversations or unrelated server channels.

## Features

- monitors theatrical releases across 12 international markets;
- prioritizes wide theatrical releases over limited releases;
- removes duplicates found in multiple regional calendars;
- excludes entries without an IMDb page, poster, or synopsis;
- filters known short films below the configured runtime threshold;
- ranks candidates by release reach, popularity, trailer availability, and ratings;
- publishes up to 10 rich Discord cards per week;
- includes posters, synopses, release dates, runtimes, genres, trailers, and source links;
- retrieves available IMDb, Rotten Tomatoes, and Metacritic ratings through OMDb;
- selects up to 5 brand-new first-season series available by subscription in the configured country;
- selects up to 5 returning series whose season 2 or later premieres during the configured window;
- displays regional streaming platforms using JustWatch data supplied through TMDb;
- publishes new series and returning seasons in separate Discord sections;
- selects up to 10 upcoming episodes from series following an approximately weekly cadence;
- excludes episode 1 so new-series and new-season premieres are not duplicated;
- publishes weekly episodes in their own Discord and mobile-feed category;
- clearly labels IMDb, Rotten Tomatoes, and Metacritic values on returning-season cards as overall series ratings;
- selects up to 5 documentary films, new docuseries, and returning docuseries seasons available by subscription;
- keeps documentaries in a dedicated Discord section and removes them from the general film and television selections;
- marks unavailable scores as unrated instead of inventing values;
- rechecks recently published films, series, seasons, episodes, and documentaries for rating and platform updates;
- stores message state locally to prevent duplicate posts;
- supports English, Romanian, or bilingual English–Romanian Discord output;
- provides explicit force-repost commands for replacing a current selection after changing presentation language.
- refreshes a separate mobile catalog every day without posting to Discord;
- retains films, series, seasons, and documentaries for 90 days and episodes for 28 days by default;
- serves both the mobile catalog and qualifying Discord publication history through a versioned read-only API;
- exposes public poster, rating, platform, and source data without exposing Discord or API secrets.

## How selection works

Version 0.6.0 monitors theatrical release calendars in the United States, United Kingdom, France, Germany, Italy, Spain, Romania, Canada, Australia, Japan, South Korea, and India.

A film opening in several monitored markets during the same week receives a stronger editorial signal. The algorithm does not automatically favor English-language films. It may publish fewer than 10 titles when a week does not contain enough well-documented releases.

The television selection is regional. By default, version 0.6.0 publishes up to five completely new series, up to five returning seasons, and up to ten episodes from ongoing series with an approximately weekly cadence. Only subscription services listed for Romania are accepted. Episode 1 is excluded from the weekly-episode section because it is already represented by the new-series or new-season selection.

The documentary section combines up to five new documentary films, new docuseries, and season 2+ documentary premieres. A candidate must use TMDb's Documentary genre, have the essential editorial metadata, and be listed on a subscription platform in the configured region. Ratings for a docuseries or one of its seasons are explicitly labelled as overall series ratings. The bot may publish fewer titles when availability or essential metadata cannot be verified.

## Requirements

- Node.js 20 or newer;
- a Discord webhook;
- a TMDb API Key (v3 auth);
- an OMDb API key.

## Quick start

```bash
git clone https://github.com/philosopheon/le-projectionniste.git
cd le-projectionniste
npm install
```

Copy `.env.example` to `.env`, then provide your own secrets:

```env
DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...
TMDB_API_KEY=your_tmdb_v3_api_key
OMDB_API_KEY=your_omdb_api_key
```

Never commit `.env`. The file is excluded by `.gitignore`.

Preview the weekly selection without publishing anything:

```bash
npm run preview
```

Publish the current selection:

```bash
npm run post-now
```

Start the built-in scheduler:

```bash
npm start
```

On Windows PowerShell, use `npm.cmd` instead of `npm` if script execution is restricted. The included preview, publication, and startup `.cmd` helpers can also be opened directly, including `preview-docs-now.cmd` and `post-docs-now.cmd`.

## Schedule

The default schedule uses the `Europe/Bucharest` time zone:

```env
PUBLISH_CRON=0 18 * * 4
REFRESH_CRON=30 18 * * *
MOBILE_CATALOG_CRON=0 9 * * *
```

- weekly publication: Thursday at 18:00;
- mobile catalog discovery: every day at 09:00;
- rating and streaming-availability refresh: every day at 18:30.

## Editorial configuration

```env
MAX_MOVIES=10
LOOKAHEAD_DAYS=7
DISCOVERY_PAGES=2
CANDIDATE_POOL=30
MIN_RUNTIME=60
REQUIRE_IMDB_ID=true
RELEASE_MARKETS=US,GB,FR,DE,IT,ES,RO,CA,AU,JP,KR,IN
OUTPUT_LANGUAGE=bilingual
TMDB_LANGUAGE=en-US
TMDB_FALLBACK_LANGUAGE=ro-RO

ENABLE_TV=true
MAX_SERIES=5
TV_LOOKAHEAD_DAYS=7
TV_CANDIDATE_POOL=20
ENABLE_RETURNING_SEASONS=true
MAX_RETURNING_SEASONS=5
RETURNING_TV_CANDIDATE_POOL=40
ENABLE_EPISODES=true
MAX_EPISODES=10
EPISODE_LOOKAHEAD_DAYS=7
EPISODE_CANDIDATE_POOL=40
REQUIRE_WEEKLY_CADENCE=true
WATCH_REGION=RO
REQUIRE_STREAMING_PROVIDER=true

ENABLE_DOCUMENTARIES=true
MAX_DOCUMENTARIES=5
DOCUMENTARY_LOOKAHEAD_DAYS=7
DOCUMENTARY_CANDIDATE_POOL=20
DOCUMENTARY_MIN_RUNTIME=40
REQUIRE_DOCUMENTARY_IMDB_ID=false
INCLUDE_RETURNING_DOCUMENTARY_SEASONS=true

MOBILE_CATALOG_ENABLED=true
MOBILE_CATALOG_CRON=0 9 * * *
MOBILE_FEED_RETENTION_DAYS=90
MOBILE_EPISODE_RETENTION_DAYS=28
```

Country values in `RELEASE_MARKETS` use two-letter country codes. `OUTPUT_LANGUAGE` accepts `en`, `ro`, or `bilingual`. For bilingual output, keep `TMDB_LANGUAGE=en-US` and `TMDB_FALLBACK_LANGUAGE=ro-RO`; the two TMDb languages must be different.

`WATCH_REGION` also uses a two-letter country code. Streaming availability varies by country; `RO` means that only subscription services listed for Romania are used in television and documentary selections. Set `ENABLE_EPISODES=false` to disable weekly episodes, `ENABLE_RETURNING_SEASONS=false` to keep only completely new general series, or `INCLUDE_RETURNING_DOCUMENTARY_SEASONS=false` to omit returning docuseries seasons.

## Commands

| Command | Purpose |
|---|---|
| `npm run preview` | Builds and displays the selection without publishing |
| `npm run preview-tv` | Displays new series, returning seasons, and weekly episodes without publishing |
| `npm run preview-docs` | Displays only the documentary selection without publishing |
| `npm run post-now` | Publishes new films, series, seasons, episodes, and documentaries immediately |
| `npm run post-tv` | Publishes only new series, returning seasons, and weekly episodes immediately |
| `npm run post-docs` | Publishes only documentary premieres immediately |
| `npm run repost-now` | Force-publishes the complete current selection again |
| `npm run repost-tv` | Force-publishes the current TV selections again |
| `npm run repost-docs` | Force-publishes the current documentary selection again |
| `npm run refresh` | Rechecks and updates ratings and streaming platforms |
| `npm run backfill-feed` | Adds the current movie selection to the mobile feed without posting to Discord |
| `npm run refresh-mobile-feed` | Refreshes the complete mobile catalog without posting to Discord |
| `npm start` | Starts the automatic scheduler |
| `npm test` | Runs the automated test suite |
| `npm run check` | Checks the Node.js entry points for syntax errors |

Repost commands intentionally bypass duplicate prevention and do not delete older Discord messages. Remove the obsolete messages manually after confirming that the replacement posts are correct. The persistent state is updated to point to the newly published cards.

`backfill-feed` is intended for recovering a mobile feed after publication history was lost or predates the public API. It stores the current movie selection in `STATE_FILE` without sending or editing Discord messages. Running it again is safe: films already present in the feed are skipped.

`refresh-mobile-feed` runs the complete mobile discovery process immediately. It updates the persistent catalog and retention windows but never sends, edits, or deletes a Discord message. Use it once after deploying version 0.6.0 to populate the catalog immediately; the daily schedule handles subsequent updates.

## Deployment

The bot can run on a computer that remains online or on a background hosting service. Railway deployment instructions are available in [docs/RAILWAY.md](docs/RAILWAY.md).

Persistent storage is required for `data/state.json`; otherwise the bot may forget which films, series, seasons, episodes, and documentaries it has already published after a redeployment.

## Mobile API

While the scheduler is running, the same Node.js process serves two public, read-only endpoints:

| Endpoint | Purpose |
|---|---|
| `GET /health` | Lightweight deployment health check |
| `GET /api/v1/releases` | Published movies, series, seasons, episodes, and documentaries, including original-language metadata |

The feed is generated from the persistent `STATE_FILE`; HTTP requests do not trigger TMDb searches and never publish anything to Discord. A separate daily scheduler refreshes the stored catalog. Configure the public behavior with:

```env
API_ENABLED=true
API_CORS_ORIGIN=*
API_MAX_ITEMS=100
MOBILE_CATALOG_ENABLED=true
MOBILE_CATALOG_CRON=0 9 * * *
MOBILE_FEED_RETENTION_DAYS=90
MOBILE_EPISODE_RETENTION_DAYS=28
```

Railway supplies `PORT` automatically. The server listens on `0.0.0.0:$PORT`, so do not hard-code a production port. The mobile app needs only the Railway HTTPS domain and never receives TMDb, OMDb, or Discord credentials. Watchlist entries are stored separately on each device and are not affected by server retention.

## Security

- never commit `.env` or paste its contents into an issue;
- treat the Discord webhook as a password;
- regenerate any key or webhook that has been exposed;
- keep production secrets in the hosting provider's environment-variable settings;
- do not grant the webhook or bot Administrator permissions.

## Data sources and attribution

Movie and television metadata and images are provided by [TMDb](https://www.themoviedb.org/). Rating data is requested through [OMDb](https://www.omdbapi.com/). Regional streaming availability is supplied by [JustWatch](https://www.justwatch.com/) through TMDb.

This product uses the TMDB API but is not endorsed or certified by TMDB.

Streaming availability data is provided by JustWatch.

## License

Copyright © 2026 Phillip S. Dănăilă.

Released under the [MIT License](LICENSE).
