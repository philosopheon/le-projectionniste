import http from "node:http";

import { loadState } from "./state.js";

const API_VERSION = 1;

function firstNonEmpty(...values) {
  return values.find((value) => typeof value === "string" && value.trim())?.trim() ?? null;
}

function isoDate(item, kind) {
  if (kind === "movie") return item.releaseDate ?? null;
  if (kind === "series") return item.firstAirDate ?? null;
  if (kind === "season") return item.seasonAirDate ?? null;
  if (kind === "episode") return item.episodeAirDate ?? null;
  if (item.documentaryType === "movie") return item.releaseDate ?? null;
  if (item.documentaryType === "season") return item.seasonAirDate ?? null;
  return item.firstAirDate ?? null;
}

function subtitle(item, kind) {
  if (kind === "movie") return "Movie / Film";
  if (kind === "series") return "New series / Serial nou";
  if (kind === "season") return `Season ${item.seasonNumber} / Sezonul ${item.seasonNumber}`;
  if (kind === "episode") {
    const code = `S${String(item.seasonNumber).padStart(2, "0")}E${String(item.episodeNumber).padStart(2, "0")}`;
    const primaryName = firstNonEmpty(item.localizations?.primary?.episodeName, item.episodeName);
    const secondaryName = firstNonEmpty(item.localizations?.secondary?.episodeName);
    const names = [primaryName, secondaryName].filter((name, index, all) => name && all.indexOf(name) === index);
    return names.length ? `${code} — ${names.join(" / ")}` : `${code} — New episode / Episod nou`;
  }
  if (item.documentaryType === "season") {
    return `Documentary season ${item.seasonNumber} / Sezon documentar ${item.seasonNumber}`;
  }
  if (item.documentaryType === "series") return "Docuseries / Serie documentară";
  return "Documentary film / Film documentar";
}

function publicRelease(entry, item, kind) {
  if (!item || !item.tmdbId || !item.title) return null;

  const primary = item.localizations?.primary ?? null;
  const secondary = item.localizations?.secondary ?? null;
  const platforms = item.providers?.subscription ?? [];

  return {
    id: kind === "episode"
      ? `episode:tmdb:${item.tmdbId}:season:${item.seasonNumber}:episode:${item.episodeNumber}`
      : kind === "season" || item.documentaryType === "season"
        ? `${kind}:tmdb:${item.tmdbId}:season:${item.seasonNumber}`
        : `${kind}:tmdb:${item.tmdbId}`,
    kind,
    documentaryType: kind === "documentary" ? item.documentaryType ?? null : null,
    tmdbId: item.tmdbId,
    imdbId: item.imdbId ?? entry.imdbId ?? null,
    title: firstNonEmpty(primary?.title, item.title, item.originalTitle),
    titleSecondary: firstNonEmpty(secondary?.title),
    originalTitle: firstNonEmpty(item.originalTitle),
    originalLanguage: firstNonEmpty(item.originalLanguage),
    subtitle: subtitle(item, kind),
    overview: firstNonEmpty(primary?.overview, item.overview),
    overviewSecondary: firstNonEmpty(secondary?.overview),
    releaseDate: isoDate(item, kind),
    seasonNumber: item.seasonNumber ?? null,
    episodeNumber: item.episodeNumber ?? null,
    posterUrl: item.posterUrl ?? null,
    trailerUrl: item.trailerUrl ?? null,
    tmdbUrl: item.tmdbUrl ?? null,
    genres: primary?.genres?.length ? primary.genres : item.genres ?? [],
    genresSecondary: secondary?.genres ?? [],
    platforms: Array.isArray(platforms) ? platforms : [],
    watchRegion: item.watchRegion ?? item.providers?.region ?? null,
    ratings: {
      imdb: entry.ratings?.imdb ?? null,
      imdbVotes: entry.ratings?.imdbVotes ?? null,
      rottenTomatoes: entry.ratings?.rottenTomatoes ?? null,
      metacritic: entry.ratings?.metacritic ?? null
    },
    postedAt: entry.postedAt ?? entry.firstSeenAt ?? entry.lastSeenAt ?? null,
    updatedAt: entry.lastCheckedAt ?? entry.lastSeenAt ?? entry.postedAt ?? null,
    feedSource: entry.messageId ? "discord" : "catalog"
  };
}

function cutoffIso(now, retentionDays) {
  const cutoff = new Date(now);
  cutoff.setUTCHours(0, 0, 0, 0);
  cutoff.setUTCDate(cutoff.getUTCDate() - retentionDays);
  return cutoff.toISOString().slice(0, 10);
}

function normalizeEntries(sources, itemKey, kind, maxItems, cutoff) {
  const releases = new Map();
  for (const entries of sources) {
    for (const entry of Object.values(entries ?? {})) {
      const release = publicRelease(entry, entry?.[itemKey], kind);
      if (!release || !release.releaseDate || release.releaseDate < cutoff) continue;
      const previous = releases.get(release.id);
      if (!previous || String(release.updatedAt ?? "") >= String(previous.updatedAt ?? "")) {
        releases.set(release.id, release);
      }
    }
  }

  return [...releases.values()]
    .sort((a, b) => String(b.postedAt ?? "").localeCompare(String(a.postedAt ?? "")))
    .slice(0, maxItems);
}

export function buildPublicFeed(state, {
  maxItems = 100,
  now = new Date(),
  retentionDays = 90,
  episodeRetentionDays = 28
} = {}) {
  const catalog = state.mobileCatalog ?? {};
  const standardCutoff = cutoffIso(now, retentionDays);
  const episodeCutoff = cutoffIso(now, episodeRetentionDays);
  const categories = {
    movies: normalizeEntries(
      [state.posted, catalog.movies],
      "movie",
      "movie",
      maxItems,
      standardCutoff
    ),
    series: normalizeEntries(
      [state.postedSeries, catalog.series],
      "series",
      "series",
      maxItems,
      standardCutoff
    ),
    seasons: normalizeEntries(
      [state.postedSeasons, catalog.seasons],
      "season",
      "season",
      maxItems,
      standardCutoff
    ),
    episodes: normalizeEntries(
      [state.postedEpisodes, catalog.episodes],
      "episode",
      "episode",
      maxItems,
      episodeCutoff
    ),
    documentaries: normalizeEntries(
      [state.postedDocumentaries, catalog.documentaries],
      "documentary",
      "documentary",
      maxItems,
      standardCutoff
    )
  };
  const releases = Object.values(categories)
    .flat()
    .sort((a, b) => {
      const posted = String(b.postedAt ?? "").localeCompare(String(a.postedAt ?? ""));
      return posted || String(b.releaseDate ?? "").localeCompare(String(a.releaseDate ?? ""));
    });

  return {
    apiVersion: API_VERSION,
    generatedAt: new Date().toISOString(),
    catalogUpdatedAt: catalog.updatedAt ?? null,
    retention: {
      standardDays: retentionDays,
      episodeDays: episodeRetentionDays
    },
    source: "Le Projectionniste",
    society: "Les Cinephiles",
    count: releases.length,
    releases,
    categories
  };
}

function sendJson(response, statusCode, body, corsOrigin) {
  response.writeHead(statusCode, {
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Origin": corsOrigin,
    "Cache-Control": statusCode === 200
      ? "public, max-age=60, stale-while-revalidate=300"
      : "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(JSON.stringify(body));
}

export function createApiHandler(config) {
  const corsOrigin = config.apiCorsOrigin || "*";

  return async function apiHandler(request, response) {
    if (request.method === "OPTIONS") {
      response.writeHead(204, {
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Origin": corsOrigin
      });
      response.end();
      return;
    }

    const requestUrl = new URL(request.url ?? "/", "http://localhost");
    if (request.method !== "GET") {
      sendJson(response, 405, { error: "Method not allowed" }, corsOrigin);
      return;
    }

    if (requestUrl.pathname === "/health" || requestUrl.pathname === "/api/v1/health") {
      sendJson(response, 200, {
        status: "ok",
        service: "le-projectionniste",
        apiVersion: API_VERSION
      }, corsOrigin);
      return;
    }

    if (requestUrl.pathname === "/api/v1/releases") {
      try {
        const state = await loadState(config.stateFile);
        sendJson(response, 200, buildPublicFeed(state, {
          maxItems: config.apiMaxItems ?? 100,
          retentionDays: config.mobileFeedRetentionDays ?? 90,
          episodeRetentionDays: config.mobileEpisodeRetentionDays ?? 28
        }), corsOrigin);
      } catch (error) {
        console.error(`[api] ${error.stack ?? error.message}`);
        sendJson(response, 500, { error: "The release feed is temporarily unavailable." }, corsOrigin);
      }
      return;
    }

    sendJson(response, 404, {
      error: "Not found",
      endpoints: ["/health", "/api/v1/releases"]
    }, corsOrigin);
  };
}

export async function startApiServer(config) {
  if (config.apiEnabled === false) return null;

  const server = http.createServer(createApiHandler(config));
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(config.port, "0.0.0.0", () => {
      server.off("error", reject);
      resolve();
    });
  });
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : config.port;
  console.log(`API mobil activ: http://0.0.0.0:${port}/api/v1/releases`);
  return server;
}

export async function stopApiServer(server) {
  if (!server?.listening) return;
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}
