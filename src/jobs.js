import { TMDbClient } from "./services/tmdb.js";
import { OMDbClient } from "./services/omdb.js";
import { DiscordWebhookClient } from "./services/discord.js";
import {
  buildHeader,
  buildMovieEmbed,
  buildReturningSeasonEmbed,
  buildReturningSeasonsHeader,
  buildSeriesEmbed,
  buildSeriesHeader
} from "./format.js";
import { releaseWindow, yearFromIso } from "./lib/dates.js";
import { sleep } from "./lib/http.js";
import { loadState, saveState, seasonStateKey, seriesStateKey, stateKey } from "./state.js";

function clients(config) {
  return {
    tmdb: new TMDbClient({
      apiKey: config.tmdbApiKey,
      language: config.language,
      fallbackLanguage: config.fallbackLanguage,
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

async function collectMovies(config, { excludeTmdbIds = new Set(), limit = config.maxMovies } = {}) {
  const { tmdb, omdb } = clients(config);
  const window = releaseWindow({ timeZone: config.timezone, days: config.lookaheadDays });
  const summaries = await tmdb.discoverInternationalReleases(window);
  const candidates = [];
  const candidatePool = config.candidatePool ?? Math.max(limit * 3, 30);

  for (const summary of summaries.slice(0, candidatePool)) {
    if (excludeTmdbIds.has(summary.id)) continue;
    try {
      const movie = await tmdb.enrichMovie(summary);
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
    try {
      const series = await tmdb.enrichSeries(summary, { watchRegion: config.watchRegion ?? "RO" });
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
    try {
      const seasons = await tmdb.enrichReturningSeasons(summary, {
        ...window,
        watchRegion: config.watchRegion ?? "RO"
      });
      for (const season of seasons) {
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

function printSeriesPreview(result, config) {
  console.log(`\n${buildSeriesHeader(result.window, { watchRegion: config.watchRegion ?? "RO" })}`);
  for (const { series, ratings } of result.series) {
    console.log(`\n${series.title} (${series.firstAirDate})`);
    console.log(`Platforme: ${series.providers.subscription.join(", ")}`);
    console.log(`IMDb: ${ratings.imdb ?? "N/A"} | Rotten Tomatoes: ${ratings.rottenTomatoes ?? "N/A"} | Metacritic: ${ratings.metacritic ?? "N/A"}`);
    console.log(`Sezon nou: ${series.numberOfSeasons === 1 ? "da" : "neconfirmat"} | Trailer: ${series.trailerUrl ? "da" : "nu"}`);
    console.log(series.tmdbUrl);
  }
}

function printReturningSeasonsPreview(result, config) {
  console.log(`\n${buildReturningSeasonsHeader(result.window, { watchRegion: config.watchRegion ?? "RO" })}`);
  for (const { season, ratings } of result.returningSeasons) {
    console.log(`\n${season.title} — Sezonul ${season.seasonNumber} (${season.seasonAirDate})`);
    console.log(`Platforme: ${season.providers.subscription.join(", ")}`);
    console.log(`IMDb (serial): ${ratings.imdb ?? "N/A"} | Rotten Tomatoes (serial): ${ratings.rottenTomatoes ?? "N/A"} | Metacritic (serial): ${ratings.metacritic ?? "N/A"}`);
    console.log(`Episoade: ${season.episodeCount ?? "neanunțate"} | Trailer: ${season.trailerUrl ? "da" : "nu"}`);
    console.log(season.tmdbUrl);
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

  return {
    ...result,
    returningSeasons: returningResult.returningSeasons
  };
}

export async function preview(config) {
  const movieResult = await collectMovies(config);
  console.log(buildHeader(movieResult.window));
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

  return {
    ...movieResult,
    seriesWindow: seriesResult.window,
    series: seriesResult.series,
    returningSeasons: seriesResult.returningSeasons ?? []
  };
}

async function publishSeriesSelection(config, discord, state) {
  if (!(config.enableTv ?? true)) return { publishedSeries: 0, publishedSeasons: 0 };
  const alreadyPostedSeries = new Set(Object.values(state.postedSeries).map((entry) => entry.tmdbId));
  const seriesResult = await collectSeries(config, { excludeTmdbIds: alreadyPostedSeries });
  if (seriesResult.series.length) {
    await discord.sendText(buildSeriesHeader(seriesResult.window, { watchRegion: config.watchRegion ?? "RO" }));
  }

  let publishedSeries = 0;
  for (const { series, ratings } of seriesResult.series) {
    try {
      const now = new Date();
      const message = await discord.sendEmbed(buildSeriesEmbed(series, ratings, { updatedAt: now }));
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
    const alreadyPostedSeasons = new Set(
      Object.values(state.postedSeasons).map((entry) => seasonStateKey(entry.tmdbId, entry.seasonNumber))
    );
    const returningResult = await collectReturningSeasons(config, { excludeSeasonKeys: alreadyPostedSeasons });
    if (returningResult.returningSeasons.length) {
      await discord.sendText(buildReturningSeasonsHeader(returningResult.window, {
        watchRegion: config.watchRegion ?? "RO"
      }));
    }

    for (const { season, ratings } of returningResult.returningSeasons) {
      try {
        const now = new Date();
        const message = await discord.sendEmbed(buildReturningSeasonEmbed(season, ratings, { updatedAt: now }));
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

  return { publishedSeries, publishedSeasons };
}

export async function publishWeekly(config) {
  const { discord } = clients(config);
  const state = await loadState(config.stateFile);
  const alreadyPosted = new Set(Object.values(state.posted).map((entry) => entry.tmdbId));
  const movieResult = await collectMovies(config, { excludeTmdbIds: alreadyPosted });
  const newMovies = movieResult.movies;
  let publishedMovies = 0;

  if (newMovies.length) await discord.sendText(buildHeader(movieResult.window));
  for (const { movie, ratings } of newMovies) {
    try {
      const now = new Date();
      const message = await discord.sendEmbed(buildMovieEmbed(movie, ratings, { updatedAt: now }));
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

  const { publishedSeries, publishedSeasons } = await publishSeriesSelection(config, discord, state);

  if (!publishedMovies && !publishedSeries && !publishedSeasons) {
    console.log("Nu există filme, seriale sau sezoane noi de publicat în această fereastră.");
  } else {
    console.log(`Au fost publicate ${publishedMovies} filme, ${publishedSeries} seriale noi și ${publishedSeasons} sezoane noi.`);
  }
  return {
    published: publishedMovies + publishedSeries + publishedSeasons,
    publishedMovies,
    publishedSeries,
    publishedSeasons
  };
}

export async function publishWeeklySeries(config) {
  const { discord } = clients(config);
  const state = await loadState(config.stateFile);
  const { publishedSeries, publishedSeasons } = await publishSeriesSelection(config, discord, state);
  console.log(`Au fost publicate ${publishedSeries} seriale noi și ${publishedSeasons} sezoane noi.`);
  return {
    published: publishedSeries + publishedSeasons,
    publishedSeries,
    publishedSeasons
  };
}

export async function refreshRatings(config) {
  const { tmdb, omdb, discord } = clients(config);
  const state = await loadState(config.stateFile);
  const cutoff = Date.now() - config.ratingRefreshDays * 24 * 60 * 60 * 1000;
  let updatedMovies = 0;
  let updatedSeries = 0;
  let updatedSeasons = 0;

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
        await discord.editEmbed(entry.messageId, buildMovieEmbed(entry.movie, ratings, { updatedAt: now }));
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
        await discord.editEmbed(entry.messageId, buildSeriesEmbed(entry.series, ratings, { updatedAt: now }));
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
        await discord.editEmbed(entry.messageId, buildReturningSeasonEmbed(entry.season, ratings, { updatedAt: now }));
        entry.ratings = ratings;
        updatedSeasons += 1;
        await sleep(1100);
      }
      entry.lastCheckedAt = now.toISOString();
    } catch (error) {
      console.warn(`[actualizare sezon] ${entry.season?.title ?? entry.tmdbId}: ${error.message}`);
    }
  }

  await saveState(config.stateFile, state);
  const updated = updatedMovies + updatedSeries + updatedSeasons;
  console.log(`Au fost actualizate ${updatedMovies} filme, ${updatedSeries} seriale noi și ${updatedSeasons} sezoane noi.`);
  return { updated, updatedMovies, updatedSeries, updatedSeasons };
}
