import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWatchProviders, TMDbClient } from "../src/services/tmdb.js";

test("discover unește piețele și favorizează lansarea internațională", async () => {
  const client = new TMDbClient({ apiKey: "test", discoveryPages: 1, releaseMarkets: ["US", "FR"] });
  client.request = async (_path, params) => ({
    results: params.region === "US"
      ? [
          { id: 1, release_date: "2026-08-10", popularity: 20 },
          { id: 2, release_date: "2026-08-11", popularity: 40 }
        ]
      : [
          { id: 1, release_date: "2026-08-12", popularity: 20 },
          { id: 3, release_date: "2026-09-01", popularity: 100 }
        ]
  });

  const results = await client.discoverInternationalReleases({
    startDate: "2026-08-08",
    endDate: "2026-08-14"
  });
  assert.deepEqual(results.map((movie) => movie.id), [1, 2]);
  assert.deepEqual(results[0].releaseMarkets, ["FR", "US"]);
  assert.equal(results[0].release_date, "2026-08-10");
});

test("enrichMovie folosește limba de rezervă pentru sinopsis și trailer", async () => {
  const client = new TMDbClient({ apiKey: "test", language: "ro-RO", fallbackLanguage: "en-US" });
  client.details = async (_id, language) => language === "ro-RO"
    ? {
        title: "Film",
        original_title: "Movie",
        overview: "",
        runtime: 100,
        release_date: "2026-08-12",
        genres: [{ name: "Dramă" }],
        external_ids: { imdb_id: "tt123" },
        videos: { results: [] },
        poster_path: "/poster.jpg"
      }
    : {
        title: "Movie",
        original_title: "Movie",
        overview: "English overview",
        videos: { results: [{ site: "YouTube", type: "Trailer", official: true, key: "abc" }] }
      };

  const result = await client.enrichMovie({
    id: 10,
    title: "Film",
    release_date: "2026-08-12",
    releaseMarkets: ["FR", "RO"]
  });
  assert.equal(result.overview, "English overview");
  assert.equal(result.trailerUrl, "https://www.youtube.com/watch?v=abc");
  assert.equal(result.imdbId, "tt123");
  assert.deepEqual(result.releaseMarkets, ["FR", "RO"]);
});

test("discoverNewSeries filtrează premierele și disponibilitatea regională", async () => {
  const client = new TMDbClient({ apiKey: "test", discoveryPages: 1 });
  let request;
  client.request = async (path, params) => {
    request = { path, params };
    return {
      results: [
        { id: 1, first_air_date: "2026-08-10", popularity: 20 },
        { id: 2, first_air_date: "2026-08-15", popularity: 100 }
      ]
    };
  };

  const results = await client.discoverNewSeries({
    startDate: "2026-08-08",
    endDate: "2026-08-14",
    watchRegion: "RO",
    requireStreamingProvider: true
  });

  assert.deepEqual(results.map((series) => series.id), [1]);
  assert.equal(request.path, "/discover/tv");
  assert.equal(request.params.watch_region, "RO");
  assert.equal(request.params.with_watch_monetization_types, "flatrate");
  assert.equal(request.params["first_air_date.gte"], "2026-08-08");
});

test("normalizeWatchProviders sortează și elimină platformele duplicate", () => {
  const providers = normalizeWatchProviders({
    results: {
      RO: {
        link: "https://www.themoviedb.org/tv/1/watch",
        flatrate: [
          { provider_id: 2, provider_name: "Max", display_priority: 2 },
          { provider_id: 1, provider_name: "Netflix", display_priority: 1 },
          { provider_id: 1, provider_name: "Netflix", display_priority: 1 }
        ]
      }
    }
  }, "RO");

  assert.deepEqual(providers.subscription, ["Netflix", "Max"]);
  assert.equal(providers.region, "RO");
  assert.match(providers.link, /watch/);
});

test("enrichSeries folosește fallback-ul și include platformele din România", async () => {
  const client = new TMDbClient({ apiKey: "test", language: "ro-RO", fallbackLanguage: "en-US" });
  client.seriesDetails = async (_id, language) => language === "ro-RO"
    ? {
        name: "Serial",
        original_name: "Series",
        overview: "",
        first_air_date: "2026-08-12",
        episode_run_time: [50],
        number_of_seasons: 1,
        number_of_episodes: 8,
        genres: [{ name: "Dramă" }],
        networks: [{ name: "Netflix" }],
        external_ids: { imdb_id: "tt789" },
        videos: { results: [] },
        poster_path: "/series.jpg"
      }
    : {
        name: "Series",
        original_name: "Series",
        overview: "English series overview",
        videos: { results: [{ site: "YouTube", type: "Trailer", official: true, key: "series" }] }
      };
  client.getSeriesAvailability = async () => ({
    region: "RO",
    link: "https://www.themoviedb.org/tv/20/watch",
    subscription: ["Netflix"],
    free: [],
    ads: [],
    rent: [],
    buy: []
  });

  const result = await client.enrichSeries({
    id: 20,
    name: "Serial",
    first_air_date: "2026-08-12",
    popularity: 30
  }, { watchRegion: "RO" });

  assert.equal(result.overview, "English series overview");
  assert.equal(result.trailerUrl, "https://www.youtube.com/watch?v=series");
  assert.equal(result.imdbId, "tt789");
  assert.deepEqual(result.providers.subscription, ["Netflix"]);
  assert.equal(result.numberOfSeasons, 1);
});
