import { fetchJson } from "../lib/http.js";

const API_BASE = "https://api.themoviedb.org/3";
const IMAGE_BASE = "https://image.tmdb.org/t/p/w500";

function chooseTrailer(videos = []) {
  return videos
    .filter((video) => video.site === "YouTube" && video.type === "Trailer")
    .sort((a, b) => Number(Boolean(b.official)) - Number(Boolean(a.official)) || String(b.published_at).localeCompare(String(a.published_at)))[0];
}

function uniqueById(items) {
  return [...new Map(items.map((item) => [item.id, item])).values()];
}

function preliminaryScore(movie) {
  const marketCount = movie.releaseMarkets?.length ?? 0;
  const popularity = Math.max(0, movie.popularity ?? 0);
  return marketCount * 18
    + Math.log1p(popularity) * 10
    + (movie.poster_path ? 5 : 0)
    + (movie.overview ? 5 : 0);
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
    language = "ro-RO",
    fallbackLanguage = "en-US",
    discoveryPages = 2,
    releaseMarkets = ["US", "GB", "FR", "DE", "IT", "ES", "RO", "CA", "AU", "JP", "KR", "IN"]
  }) {
    this.apiKey = apiKey;
    this.language = language;
    this.fallbackLanguage = fallbackLanguage;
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
    const fallback = needsFallback && this.fallbackLanguage !== this.language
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
      posterUrl: posterPath ? `${IMAGE_BASE}${posterPath}` : null,
      trailerUrl: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null,
      tmdbUrl: `https://www.themoviedb.org/movie/${summary.id}`,
      popularity: summary.popularity ?? 0,
      voteAverage: summary.vote_average ?? 0,
      voteCount: summary.vote_count ?? 0,
      originalLanguage: summary.original_language ?? null,
      releaseMarkets: summary.releaseMarkets ?? [],
      marketReleaseDates: summary.marketReleaseDates ?? {}
    };
  }
}
