import test from "node:test";
import assert from "node:assert/strict";
import { parseRatings } from "../src/services/omdb.js";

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
