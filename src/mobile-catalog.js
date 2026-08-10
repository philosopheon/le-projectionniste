import {
  documentaryStateKey,
  episodeStateKey,
  seasonStateKey,
  seriesStateKey,
  stateKey
} from "./state.js";

function timestamp(now) {
  return now.toISOString();
}

function upsert(target, key, itemKey, item, ratings, now) {
  const previous = target[key];
  const checkedAt = timestamp(now);
  target[key] = {
    ...previous,
    tmdbId: item.tmdbId,
    imdbId: item.imdbId ?? null,
    firstSeenAt: previous?.firstSeenAt ?? checkedAt,
    lastSeenAt: checkedAt,
    lastCheckedAt: checkedAt,
    ratings,
    [itemKey]: item
  };
}

function dateForEntry(entry, itemKey) {
  const item = entry?.[itemKey];
  if (!item) return null;
  if (itemKey === "movie") return item.releaseDate ?? null;
  if (itemKey === "series") return item.firstAirDate ?? null;
  if (itemKey === "season") return item.seasonAirDate ?? null;
  if (itemKey === "episode") return item.episodeAirDate ?? null;
  if (item.documentaryType === "movie") return item.releaseDate ?? null;
  if (item.documentaryType === "season") return item.seasonAirDate ?? null;
  return item.firstAirDate ?? null;
}

function cutoffIso(now, retentionDays) {
  const cutoff = new Date(now);
  cutoff.setUTCHours(0, 0, 0, 0);
  cutoff.setUTCDate(cutoff.getUTCDate() - retentionDays);
  return cutoff.toISOString().slice(0, 10);
}

function pruneCollection(entries, itemKey, cutoff) {
  let removed = 0;
  for (const [key, entry] of Object.entries(entries)) {
    const releaseDate = dateForEntry(entry, itemKey);
    const fallbackDate = String(entry?.lastSeenAt ?? entry?.firstSeenAt ?? "").slice(0, 10);
    if ((releaseDate || fallbackDate) >= cutoff) continue;
    delete entries[key];
    removed += 1;
  }
  return removed;
}

export function upsertMobileCatalog(catalog, selections, { now = new Date() } = {}) {
  for (const { movie, ratings } of selections.movies ?? []) {
    upsert(catalog.movies, stateKey(movie.tmdbId), "movie", movie, ratings, now);
  }
  for (const { series, ratings } of selections.series ?? []) {
    upsert(catalog.series, seriesStateKey(series.tmdbId), "series", series, ratings, now);
  }
  for (const { season, ratings } of selections.seasons ?? []) {
    const key = seasonStateKey(season.tmdbId, season.seasonNumber);
    upsert(catalog.seasons, key, "season", season, ratings, now);
  }
  for (const { episode, ratings } of selections.episodes ?? []) {
    const key = episodeStateKey(episode.tmdbId, episode.seasonNumber, episode.episodeNumber);
    upsert(catalog.episodes, key, "episode", episode, ratings, now);
  }
  for (const { documentary, ratings } of selections.documentaries ?? []) {
    const key = documentaryStateKey(
      documentary.documentaryType,
      documentary.tmdbId,
      documentary.seasonNumber
    );
    upsert(catalog.documentaries, key, "documentary", documentary, ratings, now);
  }
  catalog.updatedAt = timestamp(now);
}

export function pruneMobileCatalog(catalog, {
  now = new Date(),
  retentionDays = 90,
  episodeRetentionDays = 28
} = {}) {
  const standardCutoff = cutoffIso(now, retentionDays);
  const episodeCutoff = cutoffIso(now, episodeRetentionDays);
  return {
    movies: pruneCollection(catalog.movies, "movie", standardCutoff),
    series: pruneCollection(catalog.series, "series", standardCutoff),
    seasons: pruneCollection(catalog.seasons, "season", standardCutoff),
    episodes: pruneCollection(catalog.episodes, "episode", episodeCutoff),
    documentaries: pruneCollection(catalog.documentaries, "documentary", standardCutoff)
  };
}

export function mobileCatalogCounts(catalog) {
  return {
    movies: Object.keys(catalog.movies).length,
    series: Object.keys(catalog.series).length,
    seasons: Object.keys(catalog.seasons).length,
    episodes: Object.keys(catalog.episodes).length,
    documentaries: Object.keys(catalog.documentaries).length
  };
}
