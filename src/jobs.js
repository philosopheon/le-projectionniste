import { TMDbClient } from "./services/tmdb.js";
import { OMDbClient } from "./services/omdb.js";
import { DiscordWebhookClient } from "./services/discord.js";
import { buildHeader, buildMovieEmbed } from "./format.js";
import { releaseWindow, yearFromIso } from "./lib/dates.js";
import { sleep } from "./lib/http.js";
import { loadState, saveState, stateKey } from "./state.js";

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

async function collect(config, { excludeTmdbIds = new Set(), limit = config.maxMovies } = {}) {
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

export async function preview(config) {
  const result = await collect(config);
  console.log(buildHeader(result.window));
  for (const { movie, ratings } of result.movies) {
    console.log(`\n${movie.title} (${movie.releaseDate})`);
    console.log(`IMDb: ${ratings.imdb ?? "N/A"} | Rotten Tomatoes: ${ratings.rottenTomatoes ?? "N/A"}`);
    console.log(`Piețe urmărite: ${movie.releaseMarkets.join(", ")} | IMDb: ${movie.imdbId ? "da" : "nu"} | Trailer: ${movie.trailerUrl ? "da" : "nu"}`);
    console.log(movie.tmdbUrl);
  }
  return result;
}

export async function publishWeekly(config) {
  const { discord } = clients(config);
  const state = await loadState(config.stateFile);
  const alreadyPosted = new Set(Object.values(state.posted).map((entry) => entry.tmdbId));
  const result = await collect(config, { excludeTmdbIds: alreadyPosted });
  const newMovies = result.movies;

  if (!newMovies.length) {
    console.log("Nu există premiere noi de publicat în această fereastră.");
    return { published: 0 };
  }

  await discord.sendText(buildHeader(result.window));
  let published = 0;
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
      published += 1;
      await sleep(1100);
    } catch (error) {
      console.error(`[publicare] ${movie.title}: ${error.message}`);
    }
  }

  console.log(`Au fost publicate ${published} filme.`);
  return { published };
}

export async function refreshRatings(config) {
  const { omdb, discord } = clients(config);
  const state = await loadState(config.stateFile);
  const cutoff = Date.now() - config.ratingRefreshDays * 24 * 60 * 60 * 1000;
  let updated = 0;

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
        updated += 1;
        await sleep(1100);
      }
      entry.lastCheckedAt = now.toISOString();
    } catch (error) {
      console.warn(`[actualizare] ${entry.movie?.title ?? entry.tmdbId}: ${error.message}`);
    }
  }

  await saveState(config.stateFile, state);
  console.log(`Au fost actualizate ${updated} mesaje.`);
  return { updated };
}
