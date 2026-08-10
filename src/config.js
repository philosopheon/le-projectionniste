import "dotenv/config";
import path from "node:path";

function text(name, fallback = "") {
  const value = process.env[name];
  return value === undefined ? fallback : value.trim();
}

function integer(name, fallback, { min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER } = {}) {
  const raw = text(name);
  if (!raw) return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} trebuie să fie un număr întreg între ${min} și ${max}.`);
  }
  return value;
}

function boolean(name, fallback = false) {
  const raw = text(name);
  if (!raw) return fallback;
  if (["1", "true", "yes", "on"].includes(raw.toLowerCase())) return true;
  if (["0", "false", "no", "off"].includes(raw.toLowerCase())) return false;
  throw new Error(`${name} trebuie să fie true sau false.`);
}

function csv(name, fallback = []) {
  const raw = text(name);
  if (!raw) return fallback;
  return [...new Set(raw.split(",").map((value) => value.trim().toUpperCase()).filter(Boolean))];
}

export const config = Object.freeze({
  discordWebhookUrl: text("DISCORD_WEBHOOK_URL"),
  tmdbApiKey: text("TMDB_API_KEY"),
  omdbApiKey: text("OMDB_API_KEY"),
  botName: text("BOT_NAME", "Le Projectionniste"),
  botAvatarUrl: text("BOT_AVATAR_URL"),
  timezone: text("TIMEZONE", "Europe/Bucharest"),
  publishCron: text("PUBLISH_CRON", "0 18 * * 4"),
  refreshCron: text("REFRESH_CRON", "30 18 * * *"),
  mobileCatalogEnabled: boolean("MOBILE_CATALOG_ENABLED", true),
  mobileCatalogCron: text("MOBILE_CATALOG_CRON", "0 9 * * *"),
  maxMovies: integer("MAX_MOVIES", 10, { min: 1, max: 20 }),
  lookaheadDays: integer("LOOKAHEAD_DAYS", 7, { min: 1, max: 31 }),
  discoveryPages: integer("DISCOVERY_PAGES", 2, { min: 1, max: 5 }),
  candidatePool: integer("CANDIDATE_POOL", 30, { min: 10, max: 80 }),
  minRuntime: integer("MIN_RUNTIME", 60, { min: 30, max: 180 }),
  requireImdbId: boolean("REQUIRE_IMDB_ID", true),
  releaseMarkets: csv("RELEASE_MARKETS", ["US", "GB", "FR", "DE", "IT", "ES", "RO", "CA", "AU", "JP", "KR", "IN"]),
  enableTv: boolean("ENABLE_TV", true),
  maxSeries: integer("MAX_SERIES", 5, { min: 1, max: 10 }),
  tvLookaheadDays: integer("TV_LOOKAHEAD_DAYS", 7, { min: 1, max: 31 }),
  tvCandidatePool: integer("TV_CANDIDATE_POOL", 20, { min: 5, max: 50 }),
  enableReturningSeasons: boolean("ENABLE_RETURNING_SEASONS", true),
  maxReturningSeasons: integer("MAX_RETURNING_SEASONS", 5, { min: 1, max: 10 }),
  returningTvCandidatePool: integer("RETURNING_TV_CANDIDATE_POOL", 40, { min: 10, max: 80 }),
  enableEpisodes: boolean("ENABLE_EPISODES", true),
  maxEpisodes: integer("MAX_EPISODES", 10, { min: 1, max: 20 }),
  episodeLookaheadDays: integer("EPISODE_LOOKAHEAD_DAYS", 7, { min: 1, max: 14 }),
  episodeCandidatePool: integer("EPISODE_CANDIDATE_POOL", 40, { min: 10, max: 100 }),
  requireWeeklyCadence: boolean("REQUIRE_WEEKLY_CADENCE", true),
  enableDocumentaries: boolean("ENABLE_DOCUMENTARIES", true),
  maxDocumentaries: integer("MAX_DOCUMENTARIES", 5, { min: 1, max: 10 }),
  documentaryLookaheadDays: integer("DOCUMENTARY_LOOKAHEAD_DAYS", 7, { min: 1, max: 31 }),
  documentaryCandidatePool: integer("DOCUMENTARY_CANDIDATE_POOL", 20, { min: 5, max: 50 }),
  documentaryMinRuntime: integer("DOCUMENTARY_MIN_RUNTIME", 40, { min: 20, max: 180 }),
  requireDocumentaryImdbId: boolean("REQUIRE_DOCUMENTARY_IMDB_ID", false),
  includeReturningDocumentarySeasons: boolean("INCLUDE_RETURNING_DOCUMENTARY_SEASONS", true),
  watchRegion: text("WATCH_REGION", "RO").toUpperCase(),
  requireStreamingProvider: boolean("REQUIRE_STREAMING_PROVIDER", true),
  outputLanguage: text("OUTPUT_LANGUAGE", "bilingual").toLowerCase(),
  language: text("TMDB_LANGUAGE", "en-US"),
  fallbackLanguage: text("TMDB_FALLBACK_LANGUAGE", "ro-RO"),
  ratingRefreshDays: integer("RATING_REFRESH_DAYS", 14, { min: 1, max: 90 }),
  runOnStart: boolean("RUN_ON_START", false),
  apiEnabled: boolean("API_ENABLED", true),
  port: integer("PORT", 3000, { min: 0, max: 65535 }),
  apiCorsOrigin: text("API_CORS_ORIGIN", "*"),
  apiMaxItems: integer("API_MAX_ITEMS", 100, { min: 1, max: 500 }),
  mobileFeedRetentionDays: integer("MOBILE_FEED_RETENTION_DAYS", 90, { min: 7, max: 365 }),
  mobileEpisodeRetentionDays: integer("MOBILE_EPISODE_RETENTION_DAYS", 28, { min: 7, max: 90 }),
  stateFile: path.resolve(process.cwd(), text("STATE_FILE", "data/state.json"))
});

export function validateConfig({ requireDiscord = true } = {}) {
  const missing = [];
  if (!config.tmdbApiKey || config.tmdbApiKey === "replace_me") missing.push("TMDB_API_KEY");
  if (!config.omdbApiKey || config.omdbApiKey === "replace_me") missing.push("OMDB_API_KEY");
  if (
    requireDiscord &&
    (!config.discordWebhookUrl || config.discordWebhookUrl.includes("REPLACE_ME"))
  ) {
    missing.push("DISCORD_WEBHOOK_URL");
  }

  if (missing.length) {
    throw new Error(`Lipsesc valorile: ${missing.join(", ")}. Completează fișierul .env.`);
  }

  if (requireDiscord) {
    let webhook;
    try {
      webhook = new URL(config.discordWebhookUrl);
    } catch {
      throw new Error("DISCORD_WEBHOOK_URL nu este un URL valid.");
    }
    const isDiscord = ["discord.com", "discordapp.com"].includes(webhook.hostname);
    if (!isDiscord || !webhook.pathname.startsWith("/api/webhooks/")) {
      throw new Error("DISCORD_WEBHOOK_URL nu pare a fi un webhook Discord valid.");
    }
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: config.timezone }).format(new Date());
  } catch {
    throw new Error(`TIMEZONE nu este valid: ${config.timezone}`);
  }

  if (!config.releaseMarkets.length || config.releaseMarkets.some((market) => !/^[A-Z]{2}$/.test(market))) {
    throw new Error("RELEASE_MARKETS trebuie să conțină coduri de țară din două litere, separate prin virgulă.");
  }

  if (!/^[A-Z]{2}$/.test(config.watchRegion)) {
    throw new Error("WATCH_REGION trebuie să fie un cod de țară din două litere, de exemplu RO.");
  }

  if (!["en", "ro", "bilingual"].includes(config.outputLanguage)) {
    throw new Error("OUTPUT_LANGUAGE trebuie să fie en, ro sau bilingual.");
  }

  if (config.outputLanguage === "bilingual" && config.language === config.fallbackLanguage) {
    throw new Error("Pentru OUTPUT_LANGUAGE=bilingual, TMDB_LANGUAGE și TMDB_FALLBACK_LANGUAGE trebuie să fie diferite.");
  }
}
