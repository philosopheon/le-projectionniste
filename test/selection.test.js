import test from "node:test";
import assert from "node:assert/strict";
import { editorialScore, qualifiesForSelection } from "../src/jobs.js";

const config = {
  requireImdbId: true,
  minRuntime: 60
};

const completeMovie = {
  imdbId: "tt1234567",
  posterUrl: "https://example.com/poster.jpg",
  overview: "Un sinopsis suficient.",
  runtime: 105,
  trailerUrl: "https://youtube.com/watch?v=test",
  popularity: 20,
  releaseMarkets: ["FR", "RO"]
};

test("filtrul păstrează numai lungmetraje cu metadatele esențiale", () => {
  assert.equal(qualifiesForSelection(completeMovie, config), true);
  assert.equal(qualifiesForSelection({ ...completeMovie, imdbId: null }, config), false);
  assert.equal(qualifiesForSelection({ ...completeMovie, posterUrl: null }, config), false);
  assert.equal(qualifiesForSelection({ ...completeMovie, runtime: 22 }, config), false);
});

test("clasamentul favorizează răspândirea internațională și ratingurile existente", () => {
  const narrow = editorialScore({ ...completeMovie, releaseMarkets: ["US"] }, {});
  const wide = editorialScore(completeMovie, {
    imdb: "7.7",
    imdbVotes: "12,345",
    rottenTomatoes: "89%"
  });
  assert.ok(wide > narrow);
});
