# Deploying Le Projectionniste on Railway

Railway can run Le Projectionniste as a continuously active background service. The repository contains no production secrets; configure them in Railway after deployment.

## 1. Create the service

1. Sign in to [Railway](https://railway.com/).
2. Create a new project.
3. Select **Deploy from GitHub repo**.
4. Choose `philosopheon/le-projectionniste`.
5. Keep the start command as:

```text
npm start
```

The bot is a background process and does not need a public HTTP domain.

## 2. Add environment variables

Open the service's **Variables** section and add:

```env
DISCORD_WEBHOOK_URL=your_complete_discord_webhook
TMDB_API_KEY=your_tmdb_v3_api_key
OMDB_API_KEY=your_omdb_api_key
TIMEZONE=Europe/Bucharest
PUBLISH_CRON=0 18 * * 4
REFRESH_CRON=30 18 * * *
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
ENABLE_DOCUMENTARIES=true
MAX_DOCUMENTARIES=5
DOCUMENTARY_LOOKAHEAD_DAYS=7
DOCUMENTARY_CANDIDATE_POOL=20
DOCUMENTARY_MIN_RUNTIME=40
REQUIRE_DOCUMENTARY_IMDB_ID=false
INCLUDE_RETURNING_DOCUMENTARY_SEASONS=true
WATCH_REGION=RO
REQUIRE_STREAMING_PROVIDER=true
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

Without a persistent volume, a deployment can erase the publication history and allow previously posted films, series, seasons, or documentaries to be selected again. Version 0.3.1 preserves the existing state file and all previously published films, series, seasons, and documentaries.

For bilingual output, keep these three values together:

```env
OUTPUT_LANGUAGE=bilingual
TMDB_LANGUAGE=en-US
TMDB_FALLBACK_LANGUAGE=ro-RO
```

After deploying the bilingual update, use `npm run repost-tv` and `npm run repost-docs` through `railway ssh` if the current television and documentary selections must be published again. These commands do not delete the old Discord messages; remove the obsolete Romanian messages manually after checking the replacements.

## 4. Verify the deployment

Open the Railway deployment logs. A successful start displays:

```text
Le Projectionniste este activ. Fus orar: Europe/Bucharest
```

The process must remain active for the built-in `node-cron` schedules to run. Use `railway ssh` and run publication commands inside `/app` when you want to publish manually; this ensures that `/app/data/state.json` on the persistent Railway Volume is updated. Do not publish from a separate local state file when Railway is the production instance.

## Updating

Once the Railway service is connected to GitHub, new commits on the configured production branch can trigger a redeployment. Confirm that the Volume remains attached and that the environment variables are still present after configuration changes.
