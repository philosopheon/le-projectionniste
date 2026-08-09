import test from "node:test";
import assert from "node:assert/strict";
import { OMDbClient, parseRatings } from "../src/services/omdb.js";

test("parseRatings extrage IMDb, Rotten Tomatoes și Metacritic", () => {
  const result = parseRatings({
    imdbRating: "7.8",
    imdbVotes: "123,456",
    Ratings: [
      { Source: "Internet Movie Database", Value: "7.8/10" },
      { Source: "Rotten Tomatoes", Value: "91%" },
      { Source: "Metacritic", Value: "77/100" }
    ]
  });
  assert.deepEqual(result, {
    imdb: "7.8",
    imdbVotes: "123,456",
    rottenTomatoes: "91%",
    metacritic: "77/100"
  });
});

test("parseRatings nu inventează scoruri lipsă", () => {
  assert.deepEqual(parseRatings({}), {
    imdb: null,
    imdbVotes: null,
    rottenTomatoes: null,
    metacritic: null
  });
});

test("getRatings solicită tipul series pentru seriale", async (t) => {
  const originalFetch = globalThis.fetch;
  let requestedUrl;
  globalThis.fetch = async (url) => {
    requestedUrl = new URL(url);
    return new Response(JSON.stringify({
      Response: "True",
      imdbRating: "8.0",
      Ratings: []
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const client = new OMDbClient({ apiKey: "test" });
  const ratings = await client.getRatings({ imdbId: "tt123", type: "series" });

  assert.equal(requestedUrl.searchParams.get("type"), "series");
  assert.equal(requestedUrl.searchParams.get("i"), "tt123");
  assert.equal(ratings.imdb, "8.0");
});
