import test from "node:test";
import assert from "node:assert/strict";

import { addMoviesToFeedState } from "../src/jobs.js";

function emptyState() {
  return {
    version: 4,
    posted: {},
    postedSeries: {},
    postedSeasons: {},
    postedDocumentaries: {}
  };
}

test("backfill-ul adaugă filme în flux fără un mesaj Discord", () => {
  const state = emptyState();
  const movie = {
    tmdbId: 42,
    imdbId: "tt0000042",
    title: "A Feed-Only Film",
    releaseDate: "2026-08-12",
    posterUrl: "https://image.tmdb.org/t/p/w500/film.jpg"
  };
  const ratings = { imdb: "7.4", rottenTomatoes: "81%", metacritic: null };

  const added = addMoviesToFeedState(state, [{ movie, ratings }], {
    now: new Date("2026-08-10T12:00:00.000Z")
  });

  assert.equal(added, 1);
  assert.equal(state.posted["tmdb:42"].messageId, null);
  assert.equal(state.posted["tmdb:42"].feedOnly, true);
  assert.equal(state.posted["tmdb:42"].movie.title, "A Feed-Only Film");
  assert.equal(state.posted["tmdb:42"].postedAt, "2026-08-10T12:00:00.000Z");
});

test("backfill-ul nu dublează filmele deja existente", () => {
  const state = emptyState();
  state.posted["tmdb:42"] = { tmdbId: 42, movie: { tmdbId: 42, title: "Existing" } };

  const added = addMoviesToFeedState(state, [{
    movie: { tmdbId: 42, title: "Duplicate" },
    ratings: {}
  }]);

  assert.equal(added, 0);
  assert.equal(state.posted["tmdb:42"].movie.title, "Existing");
});
