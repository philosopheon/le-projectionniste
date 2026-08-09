<p align="center">
  <img src="assets/le-projectionniste-logo.png" alt="Le Projectionniste logo" width="240">
</p>

<h1 align="center">Le Projectionniste</h1>

<p align="center">
  An editorial Discord automation bot for curated international films, new streaming series, and returning seasons.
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

Le Projectionniste is a private, non-commercial Discord film-and-television curation bot created for **Le Cinephiles**, an independent film society.

Each week, the bot monitors theatrical release calendars across multiple international markets and identifies both brand-new streaming series and new seasons of existing series available by subscription in a configured country. It publishes separate curated film, new-series, and returning-season selections directly to Discord. Rather than listing every available title, it applies editorial ranking based on release reach, platform availability, popularity, metadata completeness, trailers, and existing ratings.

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
- clearly labels IMDb, Rotten Tomatoes, and Metacritic values on returning-season cards as overall series ratings;
- marks unavailable scores as unrated instead of inventing values;
- rechecks recently published films and series for rating and platform updates;
- stores message state locally to prevent duplicate posts.

## How selection works

Version 0.2 monitors theatrical release calendars in the United States, United Kingdom, France, Germany, Italy, Spain, Romania, Canada, Australia, Japan, South Korea, and India.

A film opening in several monitored markets during the same week receives a stronger editorial signal. The algorithm does not automatically favor English-language films. It may publish fewer than 10 titles when a week does not contain enough well-documented releases.

The television selection is regional. By default, version 0.2.2 publishes up to five completely new series whose first season premieres during the next seven days, plus up to five existing series whose season 2 or later starts in the same window. Only subscription services listed for Romania are accepted. A show with ordinary episodes airing during the week is not treated as a new-season premiere unless the season's own air date falls inside the window. The bot may publish fewer titles when availability or essential metadata cannot be verified.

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

On Windows PowerShell, use `npm.cmd` instead of `npm` if script execution is restricted. The included `preview-now.cmd`, `preview-tv-now.cmd`, `post-now.cmd`, `post-tv-now.cmd`, and `start-bot.cmd` files can also be opened directly.

## Schedule

The default schedule uses the `Europe/Bucharest` time zone:

```env
PUBLISH_CRON=0 18 * * 4
REFRESH_CRON=30 18 * * *
```

- weekly publication: Thursday at 18:00;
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
TMDB_LANGUAGE=en-US
TMDB_FALLBACK_LANGUAGE=en-US

ENABLE_TV=true
MAX_SERIES=5
TV_LOOKAHEAD_DAYS=7
TV_CANDIDATE_POOL=20
ENABLE_RETURNING_SEASONS=true
MAX_RETURNING_SEASONS=5
RETURNING_TV_CANDIDATE_POOL=40
WATCH_REGION=RO
REQUIRE_STREAMING_PROVIDER=true
```

Country values in `RELEASE_MARKETS` use two-letter country codes. Set `TMDB_LANGUAGE=ro-RO` if you prefer Romanian titles and synopses when TMDb provides them.

`WATCH_REGION` also uses a two-letter country code. Streaming availability varies by country; `RO` means that only subscription services listed for Romania are used in both television selections. Set `ENABLE_RETURNING_SEASONS=false` to keep only completely new series.

## Commands

| Command | Purpose |
|---|---|
| `npm run preview` | Builds and displays the selection without publishing |
| `npm run preview-tv` | Displays new series and returning seasons without publishing |
| `npm run post-now` | Publishes new films, series, and seasons immediately |
| `npm run post-tv` | Publishes only new series and returning seasons immediately |
| `npm run refresh` | Rechecks and updates ratings and streaming platforms |
| `npm start` | Starts the automatic scheduler |
| `npm test` | Runs the automated test suite |
| `npm run check` | Checks the Node.js entry points for syntax errors |

## Deployment

The bot can run on a computer that remains online or on a background hosting service. Railway deployment instructions are available in [docs/RAILWAY.md](docs/RAILWAY.md).

Persistent storage is required for `data/state.json`; otherwise the bot may forget which films and series it has already published after a redeployment.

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
