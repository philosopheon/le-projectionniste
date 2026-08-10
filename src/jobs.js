import { DOCUMENTARY_GENRE_ID, TMDbClient } from "./services/tmdb.js";
import { OMDbClient } from "./services/omdb.js";
import { DiscordWebhookClient } from "./services/discord.js";
import {
  buildHeader,
  buildDocumentaryEmbed,
  buildDocumentariesHeader,
  buildEpisodeEmbed,
  buildEpisodesHeader,
  buildMovieEmbed,
  buildReturningSeasonEmbed,
  buildReturningSeasonsHeader,
  buildSeriesEmbed,
  buildSeriesHeader
} from "./format.js";
import { releaseWindow, yearFromIso } from "./lib/dates.js";
import { sleep } from "./lib/http.js";
import {
  mobileCatalogCounts,
  pruneMobileCatalog,
  upsertMobileCatalog
} from "./mobile-catalog.js";
import {
  documentaryStateKey,
  episodeStateKey,
  loadState,
  saveState,
  seasonStateKey,
  seriesStateKey,
  stateKey
} from "./state.js";

function clients(config) {
  return {
    tmdb: new TMDbClient({
      apiKey: config.tmdbApiKey,
      language: config.language,
      fallbackLanguage: config.fallbackLanguage,
      includeSecondaryLanguage: config.outputLanguage === "bilingual",
      discoveryPages: config.discoveryPages,
      releaseMarkets: config.releaseMarkets
    }),
    omdb: new OMDbClient({ apiKey: config.omdbApiKey }),
    discord: new DiscordWebhookClient({
      webhookUrl: config.discordWebhookUrl,
      username: config.botName,
      avatarUrl: config.botAvatarUrl
    })
  };
}

function presentation(config, extra = {}) {
  return {
    outputLanguage: config.outputLanguage ?? "ro",
    ...extra
  };
}

export function qualifiesForSelection(movie, config) {
  if ((config.requireImdbId ?? true) && !movie.imdbId) return false;
  if (!movie.posterUrl) return false;
  if (!movie.overview || movie.overview === "Sinopsisul nu este încă disponibil.") return false;
  if (movie.runtime && movie.runtime < (config.minRuntime ?? 60)) return false;
  return true;
}

export function qualifiesSeriesForSelection(series, config) {
  if (!series.posterUrl) return false;
  if (!series.overview || series.overview === "Sinopsisul nu este încă disponibil.") return false;
  if (!series.firstAirDate) return false;
  if (Number.isFinite(series.numberOfSeasons) && series.numberOfSeasons > 1) return false;
  if ((config.requireStreamingProvider ?? true) && !series.providers?.subscription?.length) return false;
  return true;
}

export function qualifiesReturningSeasonForSelection(season, config) {
  if (!season.posterUrl) return false;
  if (!season.overview || season.overview === "Sinopsisul nu este încă disponibil.") return false;
  if (!season.seasonAirDate || !Number.isInteger(season.seasonNumber) || season.seasonNumber <= 1) return false;
  if ((config.requireStreamingProvider ?? true) && !season.providers?.subscription?.length) return false;
  return true;
}

export function qualifiesEpisodeForSelection(episode, config) {
  if (!episode?.posterUrl) return false;
  if (!episode.episodeAirDate) return false;
  if (!Number.isInteger(episode.seasonNumber) || episode.seasonNumber < 1) return false;
  if (!Number.isInteger(episode.episodeNumber) || episode.episodeNumber <= 1) return false;
  if ((config.requireStreamingProvider ?? true) && !episode.providers?.subscription?.length) return false;
  return true;
}

export function isDocumentary(item) {
  return item.genreIds?.includes(DOCUMENTARY_GENRE_ID) ?? false;
}

export function qualifiesDocumentaryForSelection(item, config) {
  if (!isDocumentary(item)) return false;
  if (!item.posterUrl) return false;
  if (!item.overview || item.overview === "Sinopsisul nu este încă disponibil.") return false;
  if ((config.requireDocumentaryImdbId ?? false) && !item.imdbId) return false;
  if ((config.requireStreamingProvider ?? true) && !item.providers?.subscription?.length) return false;

  if (item.documentaryType === "movie") {
    if (!item.releaseDate) return false;
    if (item.runtime && item.runtime < (config.documentaryMinRuntime ?? 40)) return false;
    return true;
  }
  if (item.documentaryType === "series") {
    if (!item.firstAirDate) return false;
    if (Number.isFinite(item.numberOfSeasons) && item.numberOfSeasons > 1) return false;
    return true;
  }
  if (item.documentaryType === "season") {
    return Boolean(item.seasonAirDate && Number.isInteger(item.seasonNumber) && item.seasonNumber > 1);
  }
  return false;
}

function parseVotes(value) {
  const parsed = Number.parseInt(String(value ?? "").replace(/[^\d]/g, ""), 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function editorialScore(movie, ratings = {}) {
  const markets = movie.releaseMarkets?.length ?? 0;
  const popularity = Math.max(0, movie.popularity ?? 0);
  const votes = parseVotes(ratings.imdbVotes);

  return markets * 18
    + Math.log1p(popularity) * 10
    + (movie.imdbId ? 20 : 0)
    + (movie.trailerUrl ? 12 : 0)
    + (movie.runtime ? 4 : 0)
    + (ratings.imdb ? 16 : 0)
    + (ratings.rottenTomatoes ? 12 : 0)
    + Math.log10(votes + 1) * 3;
}

export function seriesEditorialScore(series, ratings = {}) {
  const popularity = Math.max(0, series.popularity ?? 0);
  const votes = parseVotes(ratings.imdbVotes);
  const platformCount = series.providers?.subscription?.length ?? 0;

  return platformCount * 20
    + Math.log1p(popularity) * 12
    + (series.imdbId ? 12 : 0)
    + (series.trailerUrl ? 10 : 0)
    + (series.episodeRuntime ? 4 : 0)
    + (ratings.imdb ? 16 : 0)
    + (ratings.rottenTomatoes ? 12 : 0)
    + Math.log10(votes + 1) * 3;
}

export function returningSeasonEditorialScore(season, ratings = {}) {
  return seriesEditorialScore(season, ratings)
    + (season.episodeCount ? 4 : 0)
    + (season.seasonName ? 2 : 0);
}

export function episodeEditorialScore(episode, ratings = {}) {
  return seriesEditorialScore(episode, ratings)
    + (episode.episodeName ? 5 : 0)
    + (episode.episodeRuntime ? 3 : 0)
    + Math.min(episode.episodeNumber ?? 0, 20) / 10;
}

export function documentaryEditorialScore(item, ratings = {}) {
  const popularity = Math.max(0, item.popularity ?? 0);
  const votes = parseVotes(ratings.imdbVotes);
  const platformCount = item.providers?.subscription?.length ?? 0;
  return platformCount * 20
    + Math.log1p(popularity) * 12
    + (item.imdbId ? 12 : 0)
    + (item.trailerUrl ? 10 : 0)
    + (item.runtime || item.episodeRuntime ? 4 : 0)
    + (item.episodeCount ? 3 : 0)
    + (ratings.imdb ? 16 : 0)
    + (ratings.rottenTomatoes ? 12 : 0)
    + Math.log10(votes + 1) * 3;
}

export function addMoviesToFeedState(state, selections, { now = new Date() } = {}) {
  const timestamp = now.toISOString();
  let addedMovies = 0;

  for (const { movie, ratings } of selections) {
    const key = stateKey(movie.tmdbId);
    if (state.posted[key]) continue;
    state.posted[key] = {
      tmdbId: movie.tmdbId,
      imdbId: movie.imdbId,
      messageId: null,
      postedAt: timestamp,
      lastCheckedAt: timestamp,
      ratings,
      movie,
      feedOnly: true
    };
    addedMovies += 1;
  }

  return addedMovies;
}

async function collectMovies(config, { excludeTmdbIds = new Set(), limit = config.maxMovies } = {}) {
  const { tmdb, omdb } = clients(config);
  const window = releaseWindow({ timeZone: config.timezone, days: config.lookaheadDays });
  const summaries = await tmdb.discoverInternationalReleases(window);
  const candidates = [];
  const candidatePool = config.candidatePool ?? Math.max(limit * 3, 30);

  for (const summary of summaries.slice(0, candidatePool)) {
    if (excludeTmdbIds.has(summary.id)) continue;
    if ((config.enableDocumentaries ?? true) && summary.genre_ids?.includes(DOCUMENTARY_GENRE_ID)) continue;
    try {
      const movie = await tmdb.enrichMovie(summary);
      if ((config.enableDocumentaries ?? true) && isDocumentary(movie)) continue;
      if (!qualifiesForSelection(movie, config)) continue;
      candidates.push(movie);
      await sleep(75);
    } catch (error) {
      console.warn(`[colectare] Filmul TMDb ${summary.id} a fost omis: ${error.message}`);
    }
  }

  const movies = [];
  for (const movie of candidates) {
    try {
      const ratings = await omdb.getRatings({
        imdbId: movie.imdbId,
        title: movie.originalTitle || movie.title,
        year: yearFromIso(movie.releaseDate)
      });
      movies.push({ movie, ratings, editorialScore: editorialScore(movie, ratings) });
      await sleep(150);
    } catch (error) {
      console.warn(`[rating] Filmul TMDb ${movie.tmdbId} a fost omis: ${error.message}`);
    }
  }

  movies.sort((a, b) => b.editorialScore - a.editorialScore);
  return { window, movies: movies.slice(0, limit) };
}

async function collectSeries(config, { excludeTmdbIds = new Set(), limit = config.maxSeries ?? 5 } = {}) {
  const { tmdb, omdb } = clients(config);
  const window = releaseWindow({
    timeZone: config.timezone,
    days: config.tvLookaheadDays ?? config.lookaheadDays ?? 7
  });
  const summaries = await tmdb.discoverNewSeries({
    ...window,
    watchRegion: config.watchRegion ?? "RO",
    requireStreamingProvider: config.requireStreamingProvider ?? true
  });
  const candidates = [];
  const candidatePool = config.tvCandidatePool ?? Math.max(limit * 4, 20);

  for (const summary of summaries.slice(0, candidatePool)) {
    if (excludeTmdbIds.has(summary.id)) continue;
    if ((config.enableDocumentaries ?? true) && summary.genre_ids?.includes(DOCUMENTARY_GENRE_ID)) continue;
    try {
      const series = await tmdb.enrichSeries(summary, { watchRegion: config.watchRegion ?? "RO" });
      if ((config.enableDocumentaries ?? true) && isDocumentary(series)) continue;
      if (!qualifiesSeriesForSelection(series, config)) continue;
      candidates.push(series);
      await sleep(75);
    } catch (error) {
      console.warn(`[colectare TV] Serialul TMDb ${summary.id} a fost omis: ${error.message}`);
    }
  }

  const series = [];
  for (const item of candidates) {
    try {
      const ratings = await omdb.getRatings({
        imdbId: item.imdbId,
        title: item.originalTitle || item.title,
        year: yearFromIso(item.firstAirDate),
        type: "series"
      });
      series.push({ series: item, ratings, editorialScore: seriesEditorialScore(item, ratings) });
      await sleep(150);
    } catch (error) {
      console.warn(`[rating TV] Serialul TMDb ${item.tmdbId} a fost omis: ${error.message}`);
    }
  }

  series.sort((a, b) => b.editorialScore - a.editorialScore);
  return { window, series: series.slice(0, limit) };
}

async function collectReturningSeasons(
  config,
  { excludeSeasonKeys = new Set(), limit = config.maxReturningSeasons ?? 5 } = {}
) {
  const { tmdb, omdb } = clients(config);
  const window = releaseWindow({
    timeZone: config.timezone,
    days: config.tvLookaheadDays ?? config.lookaheadDays ?? 7
  });
  const summaries = await tmdb.discoverReturningSeries({
    ...window,
    watchRegion: config.watchRegion ?? "RO",
    requireStreamingProvider: config.requireStreamingProvider ?? true
  });
  const candidates = [];
  const candidatePool = config.returningTvCandidatePool ?? Math.max(limit * 8, 40);

  for (const summary of summaries.slice(0, candidatePool)) {
    if ((config.enableDocumentaries ?? true) && summary.genre_ids?.includes(DOCUMENTARY_GENRE_ID)) continue;
    try {
      const seasons = await tmdb.enrichReturningSeasons(summary, {
        ...window,
        watchRegion: config.watchRegion ?? "RO"
      });
      for (const season of seasons) {
        if ((config.enableDocumentaries ?? true) && isDocumentary(season)) continue;
        if (excludeSeasonKeys.has(seasonStateKey(season.tmdbId, season.seasonNumber))) continue;
        if (!qualifiesReturningSeasonForSelection(season, config)) continue;
        candidates.push(season);
      }
      await sleep(75);
    } catch (error) {
      console.warn(`[colectare sezoane] Serialul TMDb ${summary.id} a fost omis: ${error.message}`);
    }
  }

  const returningSeasons = [];
  for (const season of candidates) {
    try {
      const ratings = await omdb.getRatings({
        imdbId: season.imdbId,
        title: season.originalTitle || season.title,
        year: yearFromIso(season.seriesFirstAirDate),
        type: "series"
      });
      returningSeasons.push({
        season,
        ratings,
        editorialScore: returningSeasonEditorialScore(season, ratings)
      });
      await sleep(150);
    } catch (error) {
      console.warn(`[rating sezoane] ${season.title}, sezonul ${season.seasonNumber}, a fost omis: ${error.message}`);
    }
  }

  returningSeasons.sort((a, b) => b.editorialScore - a.editorialScore);
  return { window, returningSeasons: returningSeasons.slice(0, limit) };
}

async function collectEpisodes(
  config,
  { excludeEpisodeKeys = new Set(), limit = config.maxEpisodes ?? 10 } = {}
) {
  const { tmdb, omdb } = clients(config);
  const window = releaseWindow({
    timeZone: config.timezone,
    days: config.episodeLookaheadDays ?? config.tvLookaheadDays ?? 7
  });
  const summaries = await tmdb.discoverReturningSeries({
    ...window,
    watchRegion: config.watchRegion ?? "RO",
    requireStreamingProvider: config.requireStreamingProvider ?? true
  });
  const candidates = [];
  const candidatePool = config.episodeCandidatePool ?? Math.max(limit * 4, 40);

  for (const summary of summaries.slice(0, candidatePool)) {
    if ((config.enableDocumentaries ?? true) && summary.genre_ids?.includes(DOCUMENTARY_GENRE_ID)) continue;
    try {
      const episode = await tmdb.enrichWeeklyEpisode(summary, {
        ...window,
        watchRegion: config.watchRegion ?? "RO",
        requireWeeklyCadence: config.requireWeeklyCadence ?? true
      });
      if (!episode) continue;
      if ((config.enableDocumentaries ?? true) && isDocumentary(episode)) continue;
      const key = episodeStateKey(
        episode.tmdbId,
        episode.seasonNumber,
        episode.episodeNumber
      );
      if (excludeEpisodeKeys.has(key)) continue;
      if (!qualifiesEpisodeForSelection(episode, config)) continue;
      candidates.push(episode);
      await sleep(75);
    } catch (error) {
      console.warn(`[colectare episoade] Serialul TMDb ${summary.id} a fost omis: ${error.message}`);
    }
  }

  const episodes = [];
  for (const episode of candidates) {
    try {
      const ratings = await omdb.getRatings({
        imdbId: episode.imdbId,
        title: episode.originalTitle || episode.title,
        year: yearFromIso(episode.firstAirDate),
        type: "series"
      });
      episodes.push({
        episode,
        ratings,
        editorialScore: episodeEditorialScore(episode, ratings)
      });
      await sleep(150);
    } catch (error) {
      console.warn(`[rating episoade] ${episode.title} ${episode.seasonNumber}x${episode.episodeNumber} a fost omis: ${error.message}`);
    }
  }

  episodes.sort((a, b) => b.editorialScore - a.editorialScore);
  return { window, episodes: episodes.slice(0, limit) };
}

function documentaryYear(item) {
  if (item.documentaryType === "movie") return yearFromIso(item.releaseDate);
  if (item.documentaryType === "season") return yearFromIso(item.seriesFirstAirDate);
  return yearFromIso(item.firstAirDate);
}

function documentaryOmdbType(item) {
  return item.documentaryType === "movie" ? "movie" : "series";
}

async function collectDocumentaries(config, {
  excludeDocumentaryKeys = new Set(),
  excludeMovieIds = new Set(),
  excludeSeriesIds = new Set(),
  excludeSeasonKeys = new Set(),
  limit = config.maxDocumentaries ?? 5
} = {}) {
  const { tmdb, omdb } = clients(config);
  const window = releaseWindow({
    timeZone: config.timezone,
    days: config.documentaryLookaheadDays ?? config.lookaheadDays ?? 7
  });
  const discoveryOptions = {
    ...window,
    watchRegion: config.watchRegion ?? "RO",
    requireStreamingProvider: config.requireStreamingProvider ?? true
  };
  const [movieSummaries, seriesSummaries, returningSummaries] = await Promise.all([
    tmdb.discoverDocumentaryMovies(discoveryOptions),
    tmdb.discoverNewSeries({ ...discoveryOptions, genreId: DOCUMENTARY_GENRE_ID }),
    (config.includeReturningDocumentarySeasons ?? true)
      ? tmdb.discoverReturningSeries({ ...discoveryOptions, genreId: DOCUMENTARY_GENRE_ID })
      : Promise.resolve([])
  ]);
  const candidates = [];
  const candidatePool = config.documentaryCandidatePool ?? Math.max(limit * 4, 20);

  for (const summary of movieSummaries.slice(0, candidatePool)) {
    const key = documentaryStateKey("movie", summary.id);
    if (excludeDocumentaryKeys.has(key) || excludeMovieIds.has(summary.id)) continue;
    try {
      const item = await tmdb.enrichDocumentaryMovie(summary, { watchRegion: config.watchRegion ?? "RO" });
      if (!qualifiesDocumentaryForSelection(item, config)) continue;
      candidates.push(item);
      await sleep(75);
    } catch (error) {
      console.warn(`[colectare documentar] Filmul TMDb ${summary.id} a fost omis: ${error.message}`);
    }
  }

  for (const summary of seriesSummaries.slice(0, candidatePool)) {
    const key = documentaryStateKey("series", summary.id);
    if (excludeDocumentaryKeys.has(key) || excludeSeriesIds.has(summary.id)) continue;
    try {
      const series = await tmdb.enrichSeries(summary, { watchRegion: config.watchRegion ?? "RO" });
      const item = { ...series, documentaryType: "series" };
      if (!qualifiesDocumentaryForSelection(item, config)) continue;
      candidates.push(item);
      await sleep(75);
    } catch (error) {
      console.warn(`[colectare documentar] Docuseria TMDb ${summary.id} a fost omisă: ${error.message}`);
    }
  }

  for (const summary of returningSummaries.slice(0, candidatePool)) {
    try {
      const seasons = await tmdb.enrichReturningSeasons(summary, {
        ...window,
        watchRegion: config.watchRegion ?? "RO"
      });
      for (const season of seasons) {
        const key = documentaryStateKey("season", season.tmdbId, season.seasonNumber);
        if (excludeDocumentaryKeys.has(key)) continue;
        if (excludeSeasonKeys.has(seasonStateKey(season.tmdbId, season.seasonNumber))) continue;
        const item = { ...season, documentaryType: "season" };
        if (!qualifiesDocumentaryForSelection(item, config)) continue;
        candidates.push(item);
      }
      await sleep(75);
    } catch (error) {
      console.warn(`[colectare documentar] Sezoanele docuseriei TMDb ${summary.id} au fost omise: ${error.message}`);
    }
  }

  const documentaries = [];
  for (const item of candidates) {
    try {
      const ratings = await omdb.getRatings({
        imdbId: item.imdbId,
        title: item.originalTitle || item.title,
        year: documentaryYear(item),
        type: documentaryOmdbType(item)
      });
      documentaries.push({
        documentary: item,
        ratings,
        editorialScore: documentaryEditorialScore(item, ratings)
      });
      await sleep(150);
    } catch (error) {
      console.warn(`[rating documentar] ${item.title} a fost omis: ${error.message}`);
    }
  }

  documentaries.sort((a, b) => b.editorialScore - a.editorialScore);
  return { window, documentaries: documentaries.slice(0, limit) };
}

function printSeriesPreview(result, config) {
  console.log(`\n${buildSeriesHeader(result.window, presentation(config, { watchRegion: config.watchRegion ?? "RO" }))}`);
  for (const { series, ratings } of result.series) {
    console.log(`\n${series.title} (${series.firstAirDate})`);
    console.log(`Platforme: ${series.providers.subscription.join(", ")}`);
    console.log(`IMDb: ${ratings.imdb ?? "N/A"} | Rotten Tomatoes: ${ratings.rottenTomatoes ?? "N/A"} | Metacritic: ${ratings.metacritic ?? "N/A"}`);
    console.log(`Sezon nou: ${series.numberOfSeasons === 1 ? "da" : "neconfirmat"} | Trailer: ${series.trailerUrl ? "da" : "nu"}`);
    console.log(series.tmdbUrl);
  }
}

function printReturningSeasonsPreview(result, config) {
  console.log(`\n${buildReturningSeasonsHeader(result.window, presentation(config, { watchRegion: config.watchRegion ?? "RO" }))}`);
  for (const { season, ratings } of result.returningSeasons) {
    console.log(`\n${season.title} — Sezonul ${season.seasonNumber} (${season.seasonAirDate})`);
    console.log(`Platforme: ${season.providers.subscription.join(", ")}`);
    console.log(`IMDb (serial): ${ratings.imdb ?? "N/A"} | Rotten Tomatoes (serial): ${ratings.rottenTomatoes ?? "N/A"} | Metacritic (serial): ${ratings.metacritic ?? "N/A"}`);
    console.log(`Episoade: ${season.episodeCount ?? "neanunțate"} | Trailer: ${season.trailerUrl ? "da" : "nu"}`);
    console.log(season.tmdbUrl);
  }
}

function printEpisodesPreview(result, config) {
  console.log(`\n${buildEpisodesHeader(result.window, presentation(config, { watchRegion: config.watchRegion ?? "RO" }))}`);
  for (const { episode, ratings } of result.episodes) {
    const code = `S${String(episode.seasonNumber).padStart(2, "0")}E${String(episode.episodeNumber).padStart(2, "0")}`;
    console.log(`\n${episode.title} — ${code}: ${episode.episodeName ?? "Episod nou"} (${episode.episodeAirDate})`);
    console.log(`Platforme: ${episode.providers.subscription.join(", ")}`);
    console.log(`IMDb (serial): ${ratings.imdb ?? "N/A"} | Rotten Tomatoes (serial): ${ratings.rottenTomatoes ?? "N/A"} | Metacritic (serial): ${ratings.metacritic ?? "N/A"}`);
    console.log(`Durată: ${episode.episodeRuntime ? `${episode.episodeRuntime} min` : "neanunțată"} | Trailer serial: ${episode.trailerUrl ? "da" : "nu"}`);
    console.log(episode.tmdbUrl);
  }
}

function documentaryTypeLabel(item) {
  if (item.documentaryType === "movie") return "Film documentar";
  if (item.documentaryType === "season") return `Sezon documentar ${item.seasonNumber}`;
  return item.seriesType === "Miniseries" ? "Miniserie documentară" : "Serie documentară";
}

function documentaryPremiereDate(item) {
  if (item.documentaryType === "movie") return item.releaseDate;
  if (item.documentaryType === "season") return item.seasonAirDate;
  return item.firstAirDate;
}

function printDocumentariesPreview(result, config) {
  console.log(`\n${buildDocumentariesHeader(result.window, presentation(config, { watchRegion: config.watchRegion ?? "RO" }))}`);
  for (const { documentary, ratings } of result.documentaries) {
    console.log(`\n${documentary.title} — ${documentaryTypeLabel(documentary)} (${documentaryPremiereDate(documentary)})`);
    console.log(`Platforme: ${documentary.providers.subscription.join(", ")}`);
    const ratingScope = documentary.documentaryType === "movie" ? "documentar" : "serie";
    console.log(`IMDb (${ratingScope}): ${ratings.imdb ?? "N/A"} | Rotten Tomatoes (${ratingScope}): ${ratings.rottenTomatoes ?? "N/A"} | Metacritic (${ratingScope}): ${ratings.metacritic ?? "N/A"}`);
    console.log(`Trailer: ${documentary.trailerUrl ? "da" : "nu"}`);
    console.log(documentary.tmdbUrl);
  }
}

export async function previewSeries(config) {
  const result = await collectSeries(config);
  printSeriesPreview(result, config);

  let returningResult = { window: result.window, returningSeasons: [] };
  if (config.enableReturningSeasons ?? true) {
    returningResult = await collectReturningSeasons(config);
    printReturningSeasonsPreview(returningResult, config);
  }

  let episodeResult = { window: result.window, episodes: [] };
  if (config.enableEpisodes ?? true) {
    episodeResult = await collectEpisodes(config);
    printEpisodesPreview(episodeResult, config);
  }

  return {
    ...result,
    returningSeasons: returningResult.returningSeasons,
    episodes: episodeResult.episodes
  };
}

export async function previewDocumentaries(config) {
  const result = await collectDocumentaries(config);
  printDocumentariesPreview(result, config);
  return result;
}

export async function preview(config) {
  const movieResult = await collectMovies(config);
  console.log(buildHeader(movieResult.window, presentation(config)));
  for (const { movie, ratings } of movieResult.movies) {
    console.log(`\n${movie.title} (${movie.releaseDate})`);
    console.log(`IMDb: ${ratings.imdb ?? "N/A"} | Rotten Tomatoes: ${ratings.rottenTomatoes ?? "N/A"} | Metacritic: ${ratings.metacritic ?? "N/A"}`);
    console.log(`Piețe urmărite: ${movie.releaseMarkets.join(", ")} | IMDb: ${movie.imdbId ? "da" : "nu"} | Trailer: ${movie.trailerUrl ? "da" : "nu"}`);
    console.log(movie.tmdbUrl);
  }

  let seriesResult = { window: movieResult.window, series: [] };
  if (config.enableTv ?? true) {
    seriesResult = await previewSeries(config);
  }

  let documentaryResult = { window: movieResult.window, documentaries: [] };
  if (config.enableDocumentaries ?? true) {
    documentaryResult = await previewDocumentaries(config);
  }

  return {
    ...movieResult,
    seriesWindow: seriesResult.window,
    series: seriesResult.series,
    returningSeasons: seriesResult.returningSeasons ?? [],
    episodes: seriesResult.episodes ?? [],
    documentaryWindow: documentaryResult.window,
    documentaries: documentaryResult.documentaries
  };
}

async function publishSeriesSelection(config, discord, state, { force = false } = {}) {
  if (!(config.enableTv ?? true)) {
    return { publishedSeries: 0, publishedSeasons: 0, publishedEpisodes: 0 };
  }
  const alreadyPostedSeries = force
    ? new Set()
    : new Set(Object.values(state.postedSeries).map((entry) => entry.tmdbId));
  const seriesResult = await collectSeries(config, { excludeTmdbIds: alreadyPostedSeries });
  if (seriesResult.series.length) {
    await discord.sendText(buildSeriesHeader(seriesResult.window, presentation(config, {
      watchRegion: config.watchRegion ?? "RO"
    })));
  }

  let publishedSeries = 0;
  for (const { series, ratings } of seriesResult.series) {
    try {
      const now = new Date();
      const message = await discord.sendEmbed(buildSeriesEmbed(series, ratings, presentation(config, { updatedAt: now })));
      state.postedSeries[seriesStateKey(series.tmdbId)] = {
        tmdbId: series.tmdbId,
        imdbId: series.imdbId,
        messageId: message.id,
        postedAt: now.toISOString(),
        lastCheckedAt: now.toISOString(),
        ratings,
        series
      };
      await saveState(config.stateFile, state);
      publishedSeries += 1;
      await sleep(1100);
    } catch (error) {
      console.error(`[publicare TV] ${series.title}: ${error.message}`);
    }
  }

  let publishedSeasons = 0;
  if (config.enableReturningSeasons ?? true) {
    const alreadyPostedSeasons = force
      ? new Set()
      : new Set(
          Object.values(state.postedSeasons).map((entry) => seasonStateKey(entry.tmdbId, entry.seasonNumber))
        );
    const returningResult = await collectReturningSeasons(config, { excludeSeasonKeys: alreadyPostedSeasons });
    if (returningResult.returningSeasons.length) {
      await discord.sendText(buildReturningSeasonsHeader(returningResult.window, presentation(config, {
        watchRegion: config.watchRegion ?? "RO"
      })));
    }

    for (const { season, ratings } of returningResult.returningSeasons) {
      try {
        const now = new Date();
        const message = await discord.sendEmbed(buildReturningSeasonEmbed(season, ratings, presentation(config, { updatedAt: now })));
        state.postedSeasons[seasonStateKey(season.tmdbId, season.seasonNumber)] = {
          tmdbId: season.tmdbId,
          imdbId: season.imdbId,
          seasonNumber: season.seasonNumber,
          messageId: message.id,
          postedAt: now.toISOString(),
          lastCheckedAt: now.toISOString(),
          ratings,
          season
        };
        await saveState(config.stateFile, state);
        publishedSeasons += 1;
        await sleep(1100);
      } catch (error) {
        console.error(`[publicare sezon] ${season.title}, sezonul ${season.seasonNumber}: ${error.message}`);
      }
    }
  }

  let publishedEpisodes = 0;
  if (config.enableEpisodes ?? true) {
    const alreadyPostedEpisodes = force
      ? new Set()
      : new Set(Object.keys(state.postedEpisodes));
    const episodeResult = await collectEpisodes(config, {
      excludeEpisodeKeys: alreadyPostedEpisodes
    });
    if (episodeResult.episodes.length) {
      await discord.sendText(buildEpisodesHeader(episodeResult.window, presentation(config, {
        watchRegion: config.watchRegion ?? "RO"
      })));
    }

    for (const { episode, ratings } of episodeResult.episodes) {
      try {
        const now = new Date();
        const message = await discord.sendEmbed(buildEpisodeEmbed(
          episode,
          ratings,
          presentation(config, { updatedAt: now })
        ));
        const key = episodeStateKey(
          episode.tmdbId,
          episode.seasonNumber,
          episode.episodeNumber
        );
        state.postedEpisodes[key] = {
          tmdbId: episode.tmdbId,
          imdbId: episode.imdbId,
          seasonNumber: episode.seasonNumber,
          episodeNumber: episode.episodeNumber,
          messageId: message.id,
          postedAt: now.toISOString(),
          lastCheckedAt: now.toISOString(),
          ratings,
          episode
        };
        await saveState(config.stateFile, state);
        publishedEpisodes += 1;
        await sleep(1100);
      } catch (error) {
        console.error(`[publicare episod] ${episode.title} S${episode.seasonNumber}E${episode.episodeNumber}: ${error.message}`);
      }
    }
  }

  return { publishedSeries, publishedSeasons, publishedEpisodes };
}

async function publishDocumentarySelection(config, discord, state, { force = false } = {}) {
  if (!(config.enableDocumentaries ?? true)) return 0;
  const excludeDocumentaryKeys = force ? new Set() : new Set(Object.keys(state.postedDocumentaries));
  const excludeMovieIds = force ? new Set() : new Set(Object.values(state.posted).map((entry) => entry.tmdbId));
  const excludeSeriesIds = force ? new Set() : new Set(Object.values(state.postedSeries).map((entry) => entry.tmdbId));
  const excludeSeasonKeys = force
    ? new Set()
    : new Set(
        Object.values(state.postedSeasons).map((entry) => seasonStateKey(entry.tmdbId, entry.seasonNumber))
      );
  const result = await collectDocumentaries(config, {
    excludeDocumentaryKeys,
    excludeMovieIds,
    excludeSeriesIds,
    excludeSeasonKeys
  });
  if (result.documentaries.length) {
    await discord.sendText(buildDocumentariesHeader(result.window, presentation(config, {
      watchRegion: config.watchRegion ?? "RO"
    })));
  }

  let publishedDocumentaries = 0;
  for (const { documentary, ratings } of result.documentaries) {
    try {
      const now = new Date();
      const message = await discord.sendEmbed(buildDocumentaryEmbed(documentary, ratings, presentation(config, { updatedAt: now })));
      const key = documentaryStateKey(
        documentary.documentaryType,
        documentary.tmdbId,
        documentary.seasonNumber
      );
      state.postedDocumentaries[key] = {
        tmdbId: documentary.tmdbId,
        imdbId: documentary.imdbId,
        documentaryType: documentary.documentaryType,
        seasonNumber: documentary.seasonNumber ?? null,
        messageId: message.id,
        postedAt: now.toISOString(),
        lastCheckedAt: now.toISOString(),
        ratings,
        documentary
      };
      await saveState(config.stateFile, state);
      publishedDocumentaries += 1;
      await sleep(1100);
    } catch (error) {
      console.error(`[publicare documentar] ${documentary.title}: ${error.message}`);
    }
  }
  return publishedDocumentaries;
}

export async function publishWeekly(config, { force = false } = {}) {
  const { discord } = clients(config);
  const state = await loadState(config.stateFile);
  const alreadyPosted = force
    ? new Set()
    : new Set(Object.values(state.posted).map((entry) => entry.tmdbId));
  const movieResult = await collectMovies(config, { excludeTmdbIds: alreadyPosted });
  const newMovies = movieResult.movies;
  let publishedMovies = 0;

  if (newMovies.length) await discord.sendText(buildHeader(movieResult.window, presentation(config)));
  for (const { movie, ratings } of newMovies) {
    try {
      const now = new Date();
      const message = await discord.sendEmbed(buildMovieEmbed(movie, ratings, presentation(config, { updatedAt: now })));
      state.posted[stateKey(movie.tmdbId)] = {
        tmdbId: movie.tmdbId,
        imdbId: movie.imdbId,
        messageId: message.id,
        postedAt: now.toISOString(),
        lastCheckedAt: now.toISOString(),
        ratings,
        movie
      };
      await saveState(config.stateFile, state);
      publishedMovies += 1;
      await sleep(1100);
    } catch (error) {
      console.error(`[publicare] ${movie.title}: ${error.message}`);
    }
  }

  const { publishedSeries, publishedSeasons, publishedEpisodes } = await publishSeriesSelection(
    config,
    discord,
    state,
    { force }
  );
  const publishedDocumentaries = await publishDocumentarySelection(config, discord, state, { force });

  if (!publishedMovies && !publishedSeries && !publishedSeasons && !publishedEpisodes && !publishedDocumentaries) {
    console.log("Nu există filme, seriale, sezoane, episoade sau documentare noi de publicat în această fereastră.");
  } else {
    console.log(`Au fost publicate ${publishedMovies} filme, ${publishedSeries} seriale noi, ${publishedSeasons} sezoane noi, ${publishedEpisodes} episoade noi și ${publishedDocumentaries} documentare.`);
  }
  return {
    published: publishedMovies + publishedSeries + publishedSeasons + publishedEpisodes + publishedDocumentaries,
    publishedMovies,
    publishedSeries,
    publishedSeasons,
    publishedEpisodes,
    publishedDocumentaries
  };
}

export async function backfillFeed(config) {
  const state = await loadState(config.stateFile);
  const alreadyStored = new Set(Object.values(state.posted).map((entry) => entry.tmdbId));
  const movieResult = await collectMovies(config, { excludeTmdbIds: alreadyStored });
  const addedMovies = addMoviesToFeedState(state, movieResult.movies);

  if (addedMovies) await saveState(config.stateFile, state);
  console.log(
    addedMovies
      ? `Au fost adăugate ${addedMovies} filme în fluxul aplicației, fără publicare pe Discord.`
      : "Nu există filme noi de adăugat în fluxul aplicației."
  );

  return { added: addedMovies, addedMovies };
}

export async function refreshMobileCatalog(config) {
  if (!(config.mobileCatalogEnabled ?? true)) {
    console.log("Catalogul mobil zilnic este dezactivat.");
    return { updated: false };
  }

  const state = await loadState(config.stateFile);
  const movieResult = await collectMovies(config);
  const seriesResult = (config.enableTv ?? true)
    ? await collectSeries(config)
    : { series: [] };
  const seasonResult = (config.enableTv ?? true) && (config.enableReturningSeasons ?? true)
    ? await collectReturningSeasons(config)
    : { returningSeasons: [] };
  const episodeResult = (config.enableTv ?? true) && (config.enableEpisodes ?? true)
    ? await collectEpisodes(config)
    : { episodes: [] };
  const documentaryResult = (config.enableDocumentaries ?? true)
    ? await collectDocumentaries(config)
    : { documentaries: [] };
  const now = new Date();

  upsertMobileCatalog(state.mobileCatalog, {
    movies: movieResult.movies,
    series: seriesResult.series,
    seasons: seasonResult.returningSeasons,
    episodes: episodeResult.episodes,
    documentaries: documentaryResult.documentaries
  }, { now });

  const removed = pruneMobileCatalog(state.mobileCatalog, {
    now,
    retentionDays: config.mobileFeedRetentionDays ?? 90,
    episodeRetentionDays: config.mobileEpisodeRetentionDays ?? 28
  });
  await saveState(config.stateFile, state);

  const counts = mobileCatalogCounts(state.mobileCatalog);
  console.log(
    `Catalog mobil actualizat: ${counts.movies} filme, ${counts.series} seriale, `
    + `${counts.seasons} sezoane, ${counts.episodes} episoade și `
    + `${counts.documentaries} documentare.`
  );
  return { updated: true, counts, removed, updatedAt: state.mobileCatalog.updatedAt };
}

export async function publishWeeklySeries(config, { force = false } = {}) {
  const { discord } = clients(config);
  const state = await loadState(config.stateFile);
  const { publishedSeries, publishedSeasons, publishedEpisodes } = await publishSeriesSelection(
    config,
    discord,
    state,
    { force }
  );
  console.log(`Au fost publicate ${publishedSeries} seriale noi, ${publishedSeasons} sezoane noi și ${publishedEpisodes} episoade noi.`);
  return {
    published: publishedSeries + publishedSeasons + publishedEpisodes,
    publishedSeries,
    publishedSeasons,
    publishedEpisodes
  };
}

export async function publishWeeklyDocumentaries(config, { force = false } = {}) {
  const { discord } = clients(config);
  const state = await loadState(config.stateFile);
  const publishedDocumentaries = await publishDocumentarySelection(config, discord, state, { force });
  console.log(`Au fost publicate ${publishedDocumentaries} documentare.`);
  return { published: publishedDocumentaries, publishedDocumentaries };
}

export async function republishWeekly(config) {
  console.warn("Republicare forțată: mesajele vechi nu sunt șterse automat din Discord.");
  return publishWeekly(config, { force: true });
}

export async function republishWeeklySeries(config) {
  console.warn("Republicare TV forțată: mesajele vechi nu sunt șterse automat din Discord.");
  return publishWeeklySeries(config, { force: true });
}

export async function republishWeeklyDocumentaries(config) {
  console.warn("Republicare documentare forțată: mesajele vechi nu sunt șterse automat din Discord.");
  return publishWeeklyDocumentaries(config, { force: true });
}

export async function refreshRatings(config) {
  const { tmdb, omdb, discord } = clients(config);
  const state = await loadState(config.stateFile);
  const cutoff = Date.now() - config.ratingRefreshDays * 24 * 60 * 60 * 1000;
  let updatedMovies = 0;
  let updatedSeries = 0;
  let updatedSeasons = 0;
  let updatedEpisodes = 0;
  let updatedDocumentaries = 0;

  for (const entry of Object.values(state.posted)) {
    if (!entry.messageId || new Date(entry.postedAt).getTime() < cutoff) continue;
    try {
      const ratings = await omdb.getRatings({
        imdbId: entry.movie.imdbId,
        title: entry.movie.originalTitle || entry.movie.title,
        year: yearFromIso(entry.movie.releaseDate)
      });
      const changed = JSON.stringify(ratings) !== JSON.stringify(entry.ratings);
      const now = new Date();
      if (changed) {
        await discord.editEmbed(entry.messageId, buildMovieEmbed(entry.movie, ratings, presentation(config, { updatedAt: now })));
        entry.ratings = ratings;
        updatedMovies += 1;
        await sleep(1100);
      }
      entry.lastCheckedAt = now.toISOString();
    } catch (error) {
      console.warn(`[actualizare] ${entry.movie?.title ?? entry.tmdbId}: ${error.message}`);
    }
  }

  for (const entry of Object.values(state.postedSeries)) {
    if (!entry.messageId || new Date(entry.postedAt).getTime() < cutoff) continue;
    try {
      const [ratings, providers] = await Promise.all([
        omdb.getRatings({
          imdbId: entry.series.imdbId,
          title: entry.series.originalTitle || entry.series.title,
          year: yearFromIso(entry.series.firstAirDate),
          type: "series"
        }),
        tmdb.getSeriesAvailability(entry.series.tmdbId, config.watchRegion ?? entry.series.watchRegion ?? "RO")
      ]);
      const ratingsChanged = JSON.stringify(ratings) !== JSON.stringify(entry.ratings);
      const providersChanged = JSON.stringify(providers) !== JSON.stringify(entry.series.providers);
      const now = new Date();
      if (ratingsChanged || providersChanged) {
        entry.series.providers = providers;
        entry.series.watchRegion = providers.region;
        await discord.editEmbed(entry.messageId, buildSeriesEmbed(entry.series, ratings, presentation(config, { updatedAt: now })));
        entry.ratings = ratings;
        updatedSeries += 1;
        await sleep(1100);
      }
      entry.lastCheckedAt = now.toISOString();
    } catch (error) {
      console.warn(`[actualizare TV] ${entry.series?.title ?? entry.tmdbId}: ${error.message}`);
    }
  }

  for (const entry of Object.values(state.postedSeasons)) {
    if (!entry.messageId || new Date(entry.postedAt).getTime() < cutoff) continue;
    try {
      const [ratings, providers] = await Promise.all([
        omdb.getRatings({
          imdbId: entry.season.imdbId,
          title: entry.season.originalTitle || entry.season.title,
          year: yearFromIso(entry.season.seriesFirstAirDate),
          type: "series"
        }),
        tmdb.getSeriesAvailability(entry.season.tmdbId, config.watchRegion ?? entry.season.watchRegion ?? "RO")
      ]);
      const ratingsChanged = JSON.stringify(ratings) !== JSON.stringify(entry.ratings);
      const providersChanged = JSON.stringify(providers) !== JSON.stringify(entry.season.providers);
      const now = new Date();
      if (ratingsChanged || providersChanged) {
        entry.season.providers = providers;
        entry.season.watchRegion = providers.region;
        await discord.editEmbed(entry.messageId, buildReturningSeasonEmbed(entry.season, ratings, presentation(config, { updatedAt: now })));
        entry.ratings = ratings;
        updatedSeasons += 1;
        await sleep(1100);
      }
      entry.lastCheckedAt = now.toISOString();
    } catch (error) {
      console.warn(`[actualizare sezon] ${entry.season?.title ?? entry.tmdbId}: ${error.message}`);
    }
  }

  for (const entry of Object.values(state.postedEpisodes)) {
    if (!entry.messageId || new Date(entry.postedAt).getTime() < cutoff) continue;
    try {
      const [ratings, providers] = await Promise.all([
        omdb.getRatings({
          imdbId: entry.episode.imdbId,
          title: entry.episode.originalTitle || entry.episode.title,
          year: yearFromIso(entry.episode.firstAirDate),
          type: "series"
        }),
        tmdb.getSeriesAvailability(
          entry.episode.tmdbId,
          config.watchRegion ?? entry.episode.watchRegion ?? "RO"
        )
      ]);
      const ratingsChanged = JSON.stringify(ratings) !== JSON.stringify(entry.ratings);
      const providersChanged = JSON.stringify(providers) !== JSON.stringify(entry.episode.providers);
      const now = new Date();
      if (ratingsChanged || providersChanged) {
        entry.episode.providers = providers;
        entry.episode.watchRegion = providers.region;
        await discord.editEmbed(entry.messageId, buildEpisodeEmbed(
          entry.episode,
          ratings,
          presentation(config, { updatedAt: now })
        ));
        entry.ratings = ratings;
        updatedEpisodes += 1;
        await sleep(1100);
      }
      entry.lastCheckedAt = now.toISOString();
    } catch (error) {
      console.warn(`[actualizare episod] ${entry.episode?.title ?? entry.tmdbId}: ${error.message}`);
    }
  }

  for (const entry of Object.values(state.postedDocumentaries)) {
    if (!entry.messageId || new Date(entry.postedAt).getTime() < cutoff) continue;
    try {
      const item = entry.documentary;
      const [ratings, providers] = await Promise.all([
        omdb.getRatings({
          imdbId: item.imdbId,
          title: item.originalTitle || item.title,
          year: documentaryYear(item),
          type: documentaryOmdbType(item)
        }),
        item.documentaryType === "movie"
          ? tmdb.getMovieAvailability(item.tmdbId, config.watchRegion ?? item.watchRegion ?? "RO")
          : tmdb.getSeriesAvailability(item.tmdbId, config.watchRegion ?? item.watchRegion ?? "RO")
      ]);
      const ratingsChanged = JSON.stringify(ratings) !== JSON.stringify(entry.ratings);
      const providersChanged = JSON.stringify(providers) !== JSON.stringify(item.providers);
      const now = new Date();
      if (ratingsChanged || providersChanged) {
        item.providers = providers;
        item.watchRegion = providers.region;
        await discord.editEmbed(entry.messageId, buildDocumentaryEmbed(item, ratings, presentation(config, { updatedAt: now })));
        entry.ratings = ratings;
        updatedDocumentaries += 1;
        await sleep(1100);
      }
      entry.lastCheckedAt = now.toISOString();
    } catch (error) {
      console.warn(`[actualizare documentar] ${entry.documentary?.title ?? entry.tmdbId}: ${error.message}`);
    }
  }

  await saveState(config.stateFile, state);
  const updated = updatedMovies + updatedSeries + updatedSeasons + updatedEpisodes + updatedDocumentaries;
  console.log(`Au fost actualizate ${updatedMovies} filme, ${updatedSeries} seriale noi, ${updatedSeasons} sezoane noi, ${updatedEpisodes} episoade noi și ${updatedDocumentaries} documentare.`);
  return {
    updated,
    updatedMovies,
    updatedSeries,
    updatedSeasons,
    updatedEpisodes,
    updatedDocumentaries
  };
}
