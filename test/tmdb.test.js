import test from "node:test";
import assert from "node:assert/strict";
import { TMDbClient } from "../src/services/tmdb.js";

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
