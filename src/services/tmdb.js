import { fetchJson } from "../lib/http.js";

const API_BASE = "https://api.themoviedb.org/3";
const IMAGE_BASE = "https://image.tmdb.org/t/p/w500";
export const DOCUMENTARY_GENRE_ID = 99;

function chooseTrailer(videos = []) {
  return videos
    .filter((video) => video.site === "YouTube" && video.type === "Trailer")
    .sort((a, b) => Number(Boolean(b.official)) - Number(Boolean(a.official)) || String(b.published_at).localeCompare(String(a.published_at)))[0];
}

function uniqueById(items) {
  return [...new Map(items.map((item) => [item.id, item])).values()];
}

function providerNames(items = []) {
  const providers = [...items]
    .filter((provider) => provider?.provider_name)
    .sort((a, b) => (a.display_priority ?? 9999) - (b.display_priority ?? 9999));
  return [...new Map(providers.map((provider) => [provider.provider_id ?? provider.provider_name, provider.provider_name])).values()];
}

function movieLocalization(payload = {}, language = "") {
  return {
    language,
    title: payload.title || "",
    overview: payload.overview || "",
    genres: (payload.genres ?? []).map((genre) => genre.name).filter(Boolean)
  };
}

function seriesLocalization(payload = {}, language = "") {
  return {
    language,
    title: payload.name || "",
    overview: payload.overview || "",
    genres: (payload.genres ?? []).map((genre) => genre.name).filter(Boolean)
  };
}

export function normalizeWatchProviders(payload = {}, watchRegion = "RO") {
  const region = String(watchRegion || "RO").toUpperCase();
  const availability = payload.results?.[region] ?? {};
  return {
    region,
    link: availability.link ?? null,
    subscription: providerNames(availability.flatrate),
    free: providerNames(availability.free),
    ads: providerNames(availability.ads),
    rent: providerNames(availability.rent),
    buy: providerNames(availability.buy)
  };
}

function preliminaryScore(movie) {
  const marketCount = movie.releaseMarkets?.length ?? 0;
  const popularity = Math.max(0, movie.popularity ?? 0);
  return marketCount * 18
    + Math.log1p(popularity) * 10
    + (movie.poster_path ? 5 : 0)
    + (movie.overview ? 5 : 0);
}

function preliminarySeriesScore(series) {
  const popularity = Math.max(0, series.popularity ?? 0);
  const votes = Math.max(0, series.vote_count ?? 0);
  return Math.log1p(popularity) * 12
    + Math.log10(votes + 1) * 5
    + (series.poster_path ? 7 : 0)
    + (series.overview ? 7 : 0);
}

export function findReturningSeasonPremieres(seasons = [], { startDate, endDate }) {
  return seasons
    .filter((season) => Number.isInteger(season?.season_number) && season.season_number > 1)
    .filter((season) => season.air_date && season.air_date >= startDate && season.air_date <= endDate)
    .sort((a, b) => String(a.air_date).localeCompare(String(b.air_date)) || a.season_number - b.season_number);
}

function daysBetween(startDate, endDate) {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  return Number.isFinite(start) && Number.isFinite(end)
    ? Math.round((end - start) / 86_400_000)
    : null;
}

export function findWeeklyEpisode(series = {}, {
  startDate,
  endDate,
  requireWeeklyCadence = true
}) {
  const episode = series.next_episode_to_air;
  if (!episode?.air_date || episode.air_date < startDate || episode.air_date > endDate) return null;
  if (!Number.isInteger(episode.season_number) || episode.season_number < 1) return null;
  if (!Number.isInteger(episode.episode_number) || episode.episode_number <= 1) return null;

  if (requireWeeklyCadence) {
    const previous = series.last_episode_to_air;
    if (!previous?.air_date) return null;
    const cadence = daysBetween(previous.air_date, episode.air_date);
    if (cadence === null || cadence < 5 || cadence > 9) return null;
  }

  return episode;
}

function mergeRegionalResults(responses, { startDate, endDate }) {
  const merged = new Map();

  for (const { market, response } of responses) {
    for (const movie of response.results ?? []) {
      if (!movie.release_date || movie.release_date < startDate || movie.release_date > endDate) continue;

      const existing = merged.get(movie.id);
      if (!existing) {
        merged.set(movie.id, {
          ...movie,
          releaseMarkets: [market],
          marketReleaseDates: { [market]: movie.release_date }
        });
        continue;
      }

      existing.releaseMarkets.push(market);
      existing.marketReleaseDates[market] = movie.release_date;
      existing.release_date = [existing.release_date, movie.release_date].sort()[0];
      existing.popularity = Math.max(existing.popularity ?? 0, movie.popularity ?? 0);
      existing.vote_count = Math.max(existing.vote_count ?? 0, movie.vote_count ?? 0);
      existing.vote_average = Math.max(existing.vote_average ?? 0, movie.vote_average ?? 0);
      existing.poster_path ??= movie.poster_path;
      existing.overview ||= movie.overview;
    }
  }

  return uniqueById([...merged.values()])
    .map((movie) => ({
      ...movie,
      releaseMarkets: [...new Set(movie.releaseMarkets)].sort()
    }))
    .sort((a, b) => preliminaryScore(b) - preliminaryScore(a));
}

export class TMDbClient {
  constructor({
    apiKey,
    language = "en-US",
    fallbackLanguage = "ro-RO",
    includeSecondaryLanguage = false,
    discoveryPages = 2,
    releaseMarkets = ["US", "GB", "FR", "DE", "IT", "ES", "RO", "CA", "AU", "JP", "KR", "IN"]
  }) {
    this.apiKey = apiKey;
    this.language = language;
    this.fallbackLanguage = fallbackLanguage;
    this.includeSecondaryLanguage = includeSecondaryLanguage;
    this.discoveryPages = discoveryPages;
    this.releaseMarkets = releaseMarkets;
  }

  async request(path, params = {}) {
    const url = new URL(`${API_BASE}${path}`);
    url.search = new URLSearchParams({ api_key: this.apiKey, ...params }).toString();
    return fetchJson(url);
  }

  async discoverInternationalReleases({ startDate, endDate }) {
    const requests = [];
    for (const market of this.releaseMarkets) {
      for (let page = 1; page <= this.discoveryPages; page += 1) {
        requests.push(
          this.request("/discover/movie", {
            language: this.fallbackLanguage,
            include_adult: "false",
            include_video: "false",
            sort_by: "popularity.desc",
            region: market,
            "release_date.gte": startDate,
            "release_date.lte": endDate,
            // TMDb folosește prima valoare disponibilă; 3 pune lansarea largă înaintea celei limitate.
            with_release_type: "3|2",
            page: String(page)
          }).then((response) => ({ market, response }))
        );
      }
    }

    return mergeRegionalResults(await Promise.all(requests), { startDate, endDate });
  }

  async details(movieId, language) {
    return this.request(`/movie/${movieId}`, {
      language,
      append_to_response: "external_ids,videos"
    });
  }

  async enrichMovie(summary) {
    const localized = await this.details(summary.id, this.language);
    const localizedTrailer = chooseTrailer(localized.videos?.results);
    const needsFallback = !localized.overview || !localizedTrailer;
    const fetchedFallback = (needsFallback || this.includeSecondaryLanguage) && this.fallbackLanguage !== this.language;
    const fallback = fetchedFallback
      ? await this.details(summary.id, this.fallbackLanguage)
      : localized;

    const trailer = localizedTrailer ?? chooseTrailer(fallback.videos?.results);
    const posterPath = localized.poster_path ?? fallback.poster_path ?? summary.poster_path;
    const releaseDate = summary.release_date ?? localized.release_date ?? fallback.release_date;

    return {
      tmdbId: summary.id,
      imdbId: localized.external_ids?.imdb_id ?? fallback.external_ids?.imdb_id ?? null,
      title: localized.title || fallback.title || summary.title,
      originalTitle: localized.original_title || fallback.original_title || summary.original_title,
      overview: localized.overview || fallback.overview || "Sinopsisul nu este încă disponibil.",
      releaseDate,
      runtime: localized.runtime ?? fallback.runtime ?? null,
      genres: (localized.genres?.length ? localized.genres : fallback.genres ?? []).map((genre) => genre.name),
      genreIds: (localized.genres?.length ? localized.genres : fallback.genres ?? []).map((genre) => genre.id),
      posterUrl: posterPath ? `${IMAGE_BASE}${posterPath}` : null,
      trailerUrl: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null,
      tmdbUrl: `https://www.themoviedb.org/movie/${summary.id}`,
      popularity: summary.popularity ?? 0,
      voteAverage: summary.vote_average ?? 0,
      voteCount: summary.vote_count ?? 0,
      originalLanguage: summary.original_language ?? null,
      releaseMarkets: summary.releaseMarkets ?? [],
      marketReleaseDates: summary.marketReleaseDates ?? {},
      localizations: {
        primary: movieLocalization(localized, this.language),
        secondary: fetchedFallback
          ? movieLocalization(fallback, this.fallbackLanguage)
          : null
      }
    };
  }

  async discoverDocumentaryMovies({ startDate, endDate, watchRegion = "RO", requireStreamingProvider = true }) {
    const requests = [];
    for (let page = 1; page <= this.discoveryPages; page += 1) {
      requests.push(this.request("/discover/movie", {
        language: this.fallbackLanguage,
        include_adult: "false",
        include_video: "false",
        sort_by: "popularity.desc",
        "primary_release_date.gte": startDate,
        "primary_release_date.lte": endDate,
        with_genres: String(DOCUMENTARY_GENRE_ID),
        watch_region: watchRegion,
        ...(requireStreamingProvider ? { with_watch_monetization_types: "flatrate" } : {}),
        page: String(page)
      }));
    }

    return uniqueById((await Promise.all(requests)).flatMap((response) => response.results ?? []))
      .filter((movie) => movie.release_date >= startDate && movie.release_date <= endDate)
      .sort((a, b) => preliminaryScore(b) - preliminaryScore(a));
  }

  async movieWatchProviders(movieId) {
    return this.request(`/movie/${movieId}/watch/providers`);
  }

  async getMovieAvailability(movieId, watchRegion = "RO") {
    return normalizeWatchProviders(await this.movieWatchProviders(movieId), watchRegion);
  }

  async enrichDocumentaryMovie(summary, { watchRegion = "RO" } = {}) {
    const [movie, providers] = await Promise.all([
      this.enrichMovie(summary),
      this.getMovieAvailability(summary.id, watchRegion)
    ]);
    return {
      ...movie,
      documentaryType: "movie",
      providers,
      watchRegion: providers.region
    };
  }

  async discoverNewSeries({
    startDate,
    endDate,
    watchRegion = "RO",
    requireStreamingProvider = true,
    genreId = null
  }) {
    const requests = [];
    for (let page = 1; page <= this.discoveryPages; page += 1) {
      requests.push(this.request("/discover/tv", {
        language: this.fallbackLanguage,
        include_adult: "false",
        include_null_first_air_dates: "false",
        sort_by: "popularity.desc",
        "first_air_date.gte": startDate,
        "first_air_date.lte": endDate,
        watch_region: watchRegion,
        ...(genreId ? { with_genres: String(genreId) } : {}),
        ...(requireStreamingProvider ? { with_watch_monetization_types: "flatrate" } : {}),
        page: String(page)
      }));
    }

    const summaries = uniqueById((await Promise.all(requests)).flatMap((response) => response.results ?? []));
    return summaries
      .filter((series) => series.first_air_date >= startDate && series.first_air_date <= endDate)
      .sort((a, b) => preliminarySeriesScore(b) - preliminarySeriesScore(a));
  }

  async discoverReturningSeries({
    startDate,
    endDate,
    watchRegion = "RO",
    requireStreamingProvider = true,
    genreId = null
  }) {
    const requests = [];
    for (let page = 1; page <= this.discoveryPages; page += 1) {
      requests.push(this.request("/discover/tv", {
        language: this.fallbackLanguage,
        include_adult: "false",
        include_null_first_air_dates: "false",
        sort_by: "popularity.desc",
        "air_date.gte": startDate,
        "air_date.lte": endDate,
        watch_region: watchRegion,
        ...(genreId ? { with_genres: String(genreId) } : {}),
        ...(requireStreamingProvider ? { with_watch_monetization_types: "flatrate" } : {}),
        page: String(page)
      }));
    }

    return uniqueById((await Promise.all(requests)).flatMap((response) => response.results ?? []))
      .sort((a, b) => preliminarySeriesScore(b) - preliminarySeriesScore(a));
  }

  async seriesDetails(seriesId, language) {
    return this.request(`/tv/${seriesId}`, {
      language,
      append_to_response: "external_ids,videos"
    });
  }

  async seriesWatchProviders(seriesId) {
    return this.request(`/tv/${seriesId}/watch/providers`);
  }

  async getSeriesAvailability(seriesId, watchRegion = "RO") {
    return normalizeWatchProviders(await this.seriesWatchProviders(seriesId), watchRegion);
  }

  async enrichSeries(summary, { watchRegion = "RO" } = {}) {
    const [localized, providers] = await Promise.all([
      this.seriesDetails(summary.id, this.language),
      this.getSeriesAvailability(summary.id, watchRegion)
    ]);
    const localizedTrailer = chooseTrailer(localized.videos?.results);
    const needsFallback = !localized.overview || !localizedTrailer;
    const fetchedFallback = (needsFallback || this.includeSecondaryLanguage) && this.fallbackLanguage !== this.language;
    const fallback = fetchedFallback
      ? await this.seriesDetails(summary.id, this.fallbackLanguage)
      : localized;

    const trailer = localizedTrailer ?? chooseTrailer(fallback.videos?.results);
    const posterPath = localized.poster_path ?? fallback.poster_path ?? summary.poster_path;
    const runtimes = (localized.episode_run_time?.length
      ? localized.episode_run_time
      : fallback.episode_run_time ?? []).filter((runtime) => Number.isFinite(runtime) && runtime > 0);
    const firstAirDate = summary.first_air_date ?? localized.first_air_date ?? fallback.first_air_date;
    const networks = (localized.networks?.length ? localized.networks : fallback.networks ?? [])
      .map((network) => network.name)
      .filter(Boolean);

    return {
      tmdbId: summary.id,
      imdbId: localized.external_ids?.imdb_id ?? fallback.external_ids?.imdb_id ?? null,
      title: localized.name || fallback.name || summary.name,
      originalTitle: localized.original_name || fallback.original_name || summary.original_name,
      overview: localized.overview || fallback.overview || "Sinopsisul nu este încă disponibil.",
      firstAirDate,
      episodeRuntime: runtimes[0] ?? null,
      numberOfSeasons: localized.number_of_seasons ?? fallback.number_of_seasons ?? null,
      numberOfEpisodes: localized.number_of_episodes ?? fallback.number_of_episodes ?? null,
      seriesType: localized.type ?? fallback.type ?? null,
      genres: (localized.genres?.length ? localized.genres : fallback.genres ?? []).map((genre) => genre.name),
      genreIds: (localized.genres?.length ? localized.genres : fallback.genres ?? []).map((genre) => genre.id),
      posterUrl: posterPath ? `${IMAGE_BASE}${posterPath}` : null,
      trailerUrl: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null,
      tmdbUrl: `https://www.themoviedb.org/tv/${summary.id}`,
      popularity: summary.popularity ?? 0,
      voteAverage: summary.vote_average ?? 0,
      voteCount: summary.vote_count ?? 0,
      originalLanguage: summary.original_language ?? null,
      networks,
      providers,
      watchRegion: providers.region,
      localizations: {
        primary: seriesLocalization(localized, this.language),
        secondary: fetchedFallback
          ? seriesLocalization(fallback, this.fallbackLanguage)
          : null
      }
    };
  }

  async enrichReturningSeasons(summary, { startDate, endDate, watchRegion = "RO" }) {
    const [localized, providers] = await Promise.all([
      this.seriesDetails(summary.id, this.language),
      this.getSeriesAvailability(summary.id, watchRegion)
    ]);
    const localizedPremieres = findReturningSeasonPremieres(localized.seasons, { startDate, endDate });
    const localizedTrailer = chooseTrailer(localized.videos?.results);
    const needsFallback = !localized.overview
      || !localizedTrailer
      || !localizedPremieres.length
      || localizedPremieres.some((season) => !season.overview || !season.name);
    const fetchedFallback = (needsFallback || this.includeSecondaryLanguage) && this.fallbackLanguage !== this.language;
    const fallback = fetchedFallback
      ? await this.seriesDetails(summary.id, this.fallbackLanguage)
      : localized;
    const fallbackPremieres = findReturningSeasonPremieres(fallback.seasons, { startDate, endDate });
    const seasonNumbers = [...new Set([
      ...localizedPremieres.map((season) => season.season_number),
      ...fallbackPremieres.map((season) => season.season_number)
    ])].sort((a, b) => a - b);
    const localizedByNumber = new Map(localizedPremieres.map((season) => [season.season_number, season]));
    const fallbackByNumber = new Map(fallbackPremieres.map((season) => [season.season_number, season]));
    const trailer = localizedTrailer ?? chooseTrailer(fallback.videos?.results);
    const runtimes = (localized.episode_run_time?.length
      ? localized.episode_run_time
      : fallback.episode_run_time ?? []).filter((runtime) => Number.isFinite(runtime) && runtime > 0);
    const networks = (localized.networks?.length ? localized.networks : fallback.networks ?? [])
      .map((network) => network.name)
      .filter(Boolean);
    const genres = (localized.genres?.length ? localized.genres : fallback.genres ?? [])
      .map((genre) => genre.name);
    const genreIds = (localized.genres?.length ? localized.genres : fallback.genres ?? [])
      .map((genre) => genre.id);

    return seasonNumbers.map((seasonNumber) => {
      const localizedSeason = localizedByNumber.get(seasonNumber) ?? {};
      const fallbackSeason = fallbackByNumber.get(seasonNumber) ?? {};
      const season = localizedSeason.air_date ? localizedSeason : fallbackSeason;
      const posterPath = localizedSeason.poster_path
        ?? fallbackSeason.poster_path
        ?? localized.poster_path
        ?? fallback.poster_path
        ?? summary.poster_path;

      return {
        tmdbId: summary.id,
        imdbId: localized.external_ids?.imdb_id ?? fallback.external_ids?.imdb_id ?? null,
        title: localized.name || fallback.name || summary.name,
        originalTitle: localized.original_name || fallback.original_name || summary.original_name,
        overview: localizedSeason.overview
          || fallbackSeason.overview
          || localized.overview
          || fallback.overview
          || "Sinopsisul nu este încă disponibil.",
        seriesFirstAirDate: localized.first_air_date ?? fallback.first_air_date ?? summary.first_air_date,
        seasonNumber,
        seasonName: localizedSeason.name || fallbackSeason.name || `Sezonul ${seasonNumber}`,
        seasonAirDate: season.air_date,
        episodeCount: localizedSeason.episode_count ?? fallbackSeason.episode_count ?? null,
        episodeRuntime: runtimes[0] ?? null,
        numberOfSeasons: localized.number_of_seasons ?? fallback.number_of_seasons ?? null,
        seriesType: localized.type ?? fallback.type ?? null,
        genres,
        genreIds,
        posterUrl: posterPath ? `${IMAGE_BASE}${posterPath}` : null,
        trailerUrl: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null,
        tmdbUrl: `https://www.themoviedb.org/tv/${summary.id}/season/${seasonNumber}`,
        seriesTmdbUrl: `https://www.themoviedb.org/tv/${summary.id}`,
        popularity: summary.popularity ?? 0,
        voteAverage: summary.vote_average ?? 0,
        voteCount: summary.vote_count ?? 0,
        originalLanguage: summary.original_language ?? null,
        networks,
        providers,
        watchRegion: providers.region,
        localizations: {
          primary: {
            ...seriesLocalization(localized, this.language),
            overview: localizedSeason.overview || localized.overview || "",
            seasonName: localizedSeason.name || ""
          },
          secondary: fetchedFallback
            ? {
                ...seriesLocalization(fallback, this.fallbackLanguage),
                overview: fallbackSeason.overview || fallback.overview || "",
                seasonName: fallbackSeason.name || ""
              }
            : null
        }
      };
    });
  }

  async enrichWeeklyEpisode(summary, {
    startDate,
    endDate,
    watchRegion = "RO",
    requireWeeklyCadence = true
  }) {
    const [localized, providers] = await Promise.all([
      this.seriesDetails(summary.id, this.language),
      this.getSeriesAvailability(summary.id, watchRegion)
    ]);
    const localizedEpisode = findWeeklyEpisode(localized, {
      startDate,
      endDate,
      requireWeeklyCadence
    });
    if (!localizedEpisode) return null;

    const fetchedFallback = this.fallbackLanguage !== this.language
      && (this.includeSecondaryLanguage || !localizedEpisode.overview || !localizedEpisode.name);
    const fallback = fetchedFallback
      ? await this.seriesDetails(summary.id, this.fallbackLanguage)
      : localized;
    const fallbackEpisode = findWeeklyEpisode(fallback, {
      startDate,
      endDate,
      requireWeeklyCadence
    }) ?? {};
    const trailer = chooseTrailer(localized.videos?.results)
      ?? chooseTrailer(fallback.videos?.results);
    const posterPath = localized.poster_path ?? fallback.poster_path ?? summary.poster_path;
    const genres = (localized.genres?.length ? localized.genres : fallback.genres ?? []);
    const networks = (localized.networks?.length ? localized.networks : fallback.networks ?? [])
      .map((network) => network.name)
      .filter(Boolean);
    const runtimes = (localized.episode_run_time?.length
      ? localized.episode_run_time
      : fallback.episode_run_time ?? []).filter((runtime) => Number.isFinite(runtime) && runtime > 0);
    const episodeRuntime = localizedEpisode.runtime
      ?? fallbackEpisode.runtime
      ?? runtimes[0]
      ?? null;

    return {
      tmdbId: summary.id,
      imdbId: localized.external_ids?.imdb_id ?? fallback.external_ids?.imdb_id ?? null,
      title: localized.name || fallback.name || summary.name,
      originalTitle: localized.original_name || fallback.original_name || summary.original_name,
      overview: localizedEpisode.overview
        || fallbackEpisode.overview
        || localized.overview
        || fallback.overview
        || "Sinopsisul nu este încă disponibil.",
      firstAirDate: localized.first_air_date ?? fallback.first_air_date ?? summary.first_air_date,
      seasonNumber: localizedEpisode.season_number,
      episodeNumber: localizedEpisode.episode_number,
      episodeName: localizedEpisode.name || fallbackEpisode.name || `Episode ${localizedEpisode.episode_number}`,
      episodeAirDate: localizedEpisode.air_date,
      episodeRuntime,
      genres: genres.map((genre) => genre.name).filter(Boolean),
      genreIds: genres.map((genre) => genre.id).filter(Number.isInteger),
      posterUrl: posterPath ? `${IMAGE_BASE}${posterPath}` : null,
      trailerUrl: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null,
      tmdbUrl: `https://www.themoviedb.org/tv/${summary.id}/season/${localizedEpisode.season_number}/episode/${localizedEpisode.episode_number}`,
      seriesTmdbUrl: `https://www.themoviedb.org/tv/${summary.id}`,
      popularity: summary.popularity ?? 0,
      voteAverage: summary.vote_average ?? 0,
      voteCount: summary.vote_count ?? 0,
      originalLanguage: summary.original_language ?? null,
      networks,
      providers,
      watchRegion: providers.region,
      localizations: {
        primary: {
          ...seriesLocalization(localized, this.language),
          overview: localizedEpisode.overview || localized.overview || "",
          episodeName: localizedEpisode.name || ""
        },
        secondary: fetchedFallback
          ? {
              ...seriesLocalization(fallback, this.fallbackLanguage),
              overview: fallbackEpisode.overview || fallback.overview || "",
              episodeName: fallbackEpisode.name || ""
            }
          : null
      }
    };
  }
}
