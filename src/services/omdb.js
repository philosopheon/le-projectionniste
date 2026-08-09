import { fetchJson } from "../lib/http.js";

const API_BASE = "https://www.omdbapi.com/";

export function parseRatings(payload = {}) {
  const ratings = new Map((payload.Ratings ?? []).map((rating) => [rating.Source, rating.Value]));
  const imdb = payload.imdbRating && payload.imdbRating !== "N/A"
    ? payload.imdbRating
    : ratings.get("Internet Movie Database")?.replace("/10", "") ?? null;

  return {
    imdb,
    imdbVotes: payload.imdbVotes && payload.imdbVotes !== "N/A" ? payload.imdbVotes : null,
    rottenTomatoes: ratings.get("Rotten Tomatoes") ?? null,
    metacritic: ratings.get("Metacritic") ?? (payload.Metascore && payload.Metascore !== "N/A" ? `${payload.Metascore}/100` : null)
  };
}

export class OMDbClient {
  constructor({ apiKey }) {
    this.apiKey = apiKey;
  }

  async getRatings({ imdbId, title, year, type = "movie" }) {
    const url = new URL(API_BASE);
    url.searchParams.set("apikey", this.apiKey);
    url.searchParams.set("type", type);
    url.searchParams.set("r", "json");
    if (imdbId) {
      url.searchParams.set("i", imdbId);
    } else {
      url.searchParams.set("t", title);
      if (year) url.searchParams.set("y", year);
    }

    const payload = await fetchJson(url);
    if (payload.Response === "False") {
      if (/invalid api key/i.test(payload.Error ?? "")) {
        throw new Error("OMDb a respins cheia API. Verifică OMDB_API_KEY.");
      }
      return { imdb: null, imdbVotes: null, rottenTomatoes: null, metacritic: null };
    }
    return parseRatings(payload);
  }
}
