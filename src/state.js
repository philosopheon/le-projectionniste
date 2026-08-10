import fs from "node:fs/promises";
import path from "node:path";

const EMPTY_MOBILE_CATALOG = {
  updatedAt: null,
  movies: {},
  series: {},
  seasons: {},
  episodes: {},
  documentaries: {}
};

const EMPTY_STATE = {
  version: 6,
  posted: {},
  postedSeries: {},
  postedSeasons: {},
  postedEpisodes: {},
  postedDocumentaries: {},
  mobileCatalog: EMPTY_MOBILE_CATALOG
};

function objectOrEmpty(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function normalizeMobileCatalog(value) {
  const catalog = objectOrEmpty(value);
  return {
    updatedAt: typeof catalog.updatedAt === "string" ? catalog.updatedAt : null,
    movies: objectOrEmpty(catalog.movies),
    series: objectOrEmpty(catalog.series),
    seasons: objectOrEmpty(catalog.seasons),
    episodes: objectOrEmpty(catalog.episodes),
    documentaries: objectOrEmpty(catalog.documentaries)
  };
}

export async function loadState(filePath) {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return {
      version: 6,
      posted: objectOrEmpty(parsed.posted),
      postedSeries: objectOrEmpty(parsed.postedSeries),
      postedSeasons: objectOrEmpty(parsed.postedSeasons),
      postedEpisodes: objectOrEmpty(parsed.postedEpisodes),
      postedDocumentaries: objectOrEmpty(parsed.postedDocumentaries),
      mobileCatalog: normalizeMobileCatalog(parsed.mobileCatalog)
    };
  } catch (error) {
    if (error.code === "ENOENT") return structuredClone(EMPTY_STATE);
    throw new Error(`Nu am putut citi starea botului: ${error.message}`);
  }
}

export async function saveState(filePath, state) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.tmp`;
  await fs.writeFile(tempPath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  await fs.rename(tempPath, filePath);
}

export function stateKey(tmdbId) {
  return `tmdb:${tmdbId}`;
}

export function seriesStateKey(tmdbId) {
  return `tmdb-tv:${tmdbId}`;
}

export function seasonStateKey(tmdbId, seasonNumber) {
  return `tmdb-tv:${tmdbId}:season:${seasonNumber}`;
}

export function episodeStateKey(tmdbId, seasonNumber, episodeNumber) {
  return `tmdb-tv:${tmdbId}:season:${seasonNumber}:episode:${episodeNumber}`;
}

export function documentaryStateKey(type, tmdbId, seasonNumber = null) {
  if (type === "season") return `tmdb-documentary:tv:${tmdbId}:season:${seasonNumber}`;
  if (type === "series") return `tmdb-documentary:tv:${tmdbId}`;
  return `tmdb-documentary:movie:${tmdbId}`;
}
