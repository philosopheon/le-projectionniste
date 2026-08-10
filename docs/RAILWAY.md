# Deploying Le Projectionniste on Railway

Railway can run Le Projectionniste as a continuously active scheduler and serve its read-only mobile feed from the same process. The repository contains no production secrets; configure them in Railway after deployment.

## 1. Create the service

1. Sign in to [Railway](https://railway.com/).
2. Create a new project.
3. Select **Deploy from GitHub repo**.
4. Choose `philosopheon/le-projectionniste`.
5. Keep the start command as:

```text
npm start
```

The scheduler itself runs in the background. Version 0.6.0 also maintains a daily catalog of films, series, seasons, weekly episodes, and documentaries for the mobile app, so a public Railway domain is required for the companion app.

## 2. Add environment variables

Open the service's **Variables** section and add:

```env
DISCORD_WEBHOOK_URL=your_complete_discord_webhook
TMDB_API_KEY=your_tmdb_v3_api_key
OMDB_API_KEY=your_omdb_api_key
TIMEZONE=Europe/Bucharest
PUBLISH_CRON=0 18 * * 4
REFRESH_CRON=30 18 * * *
MOBILE_CATALOG_ENABLED=true
MOBILE_CATALOG_CRON=0 9 * * *
MOBILE_FEED_RETENTION_DAYS=90
MOBILE_EPISODE_RETENTION_DAYS=28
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
ENABLE_DOCUMENTARIES=true
MAX_DOCUMENTARIES=5
DOCUMENTARY_LOOKAHEAD_DAYS=7
DOCUMENTARY_CANDIDATE_POOL=20
DOCUMENTARY_MIN_RUNTIME=40
REQUIRE_DOCUMENTARY_IMDB_ID=false
INCLUDE_RETURNING_DOCUMENTARY_SEASONS=true
WATCH_REGION=RO
REQUIRE_STREAMING_PROVIDER=true
API_ENABLED=true
API_CORS_ORIGIN=*
API_MAX_ITEMS=100
STATE_FILE=/app/data/state.json
```

Do not upload the local `.env` file and do not place secret values in repository files, build logs, issues, or screenshots.

## 3. Add persistent storage

Attach a Railway Volume to the service and mount it at:

```text
/app/data
```

The matching variable must remain:

```env
STATE_FILE=/app/data/state.json
```

Without a persistent volume, a deployment can erase both the publication history and the mobile feed. Version 0.6.0 migrates the existing state and preserves publication history while adding the independent daily mobile catalog.

For bilingual output, keep these three values together:

```env
OUTPUT_LANGUAGE=bilingual
TMDB_LANGUAGE=en-US
TMDB_FALLBACK_LANGUAGE=ro-RO
```

After deploying the bilingual update, use `npm run repost-tv` and `npm run repost-docs` through `railway ssh` if the current television and documentary selections must be published again. These commands do not delete the old Discord messages; remove the obsolete Romanian messages manually after checking the replacements.

## 4. Generate the public mobile API domain

Open the service's **Settings → Networking → Public Networking** section and select **Generate Domain**. Railway creates an HTTPS address such as:

```text
https://your-service.up.railway.app
```

Do not create a fixed `PORT` variable unless you have a specific reason. Railway supplies it automatically, and Le Projectionniste listens on `0.0.0.0:$PORT`.

Test these addresses in a browser after the deployment becomes active:

```text
https://your-service.up.railway.app/health
https://your-service.up.railway.app/api/v1/releases
```

The second address returns the retained mobile catalog together with qualifying Discord publication history from `/app/data/state.json`. It intentionally excludes webhook URLs, API keys, and Discord message IDs.

## 5. Verify the deployment

Open the Railway deployment logs. A successful start displays:

```text
Le Projectionniste este activ. Fus orar: Europe/Bucharest
API mobil activ: http://0.0.0.0:<port>/api/v1/releases
Catalog mobil: 0 9 * * *
```

The process must remain active for the built-in `node-cron` schedules to run. Use `railway ssh` and run publication commands inside `/app` when you want to publish manually; this ensures that `/app/data/state.json` on the persistent Railway Volume is updated. Do not publish from a separate local state file when Railway is the production instance.

After the first version 0.6.0 deployment, populate the catalog immediately from Railway SSH:

```text
cd /app
npm run refresh-mobile-feed
```

This command does not post to Discord. Afterwards the catalog refreshes daily at 09:00 in `TIMEZONE`; Discord publication remains Thursday at 18:00 and the rating/platform refresh remains daily at 18:30.

## Updating

Once the Railway service is connected to GitHub, new commits on the configured production branch can trigger a redeployment. Confirm that the Volume remains attached and that the environment variables are still present after configuration changes.
