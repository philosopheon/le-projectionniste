import test from "node:test";
import assert from "node:assert/strict";

import {
  mobileCatalogCounts,
  pruneMobileCatalog,
  upsertMobileCatalog
} from "../src/mobile-catalog.js";

function emptyCatalog() {
  return {
    updatedAt: null,
    movies: {},
    series: {},
    seasons: {},
    episodes: {},
    documentaries: {}
  };
}

test("catalogul mobil actualizează titlurile fără date Discord", () => {
  const catalog = emptyCatalog();
  upsertMobileCatalog(catalog, {
    movies: [{
      movie: {
        tmdbId: 10,
        imdbId: "tt10",
        title: "Daily Film",
        releaseDate: "2026-08-12"
      },
      ratings: { imdb: "7.4" }
    }],
    episodes: [{
      episode: {
        tmdbId: 20,
        title: "Daily Series",
        seasonNumber: 2,
        episodeNumber: 4,
        episodeAirDate: "2026-08-13"
      },
      ratings: { imdb: "8.0" }
    }]
  }, { now: new Date("2026-08-10T09:00:00.000Z") });

  assert.equal(catalog.updatedAt, "2026-08-10T09:00:00.000Z");
  assert.equal(catalog.movies["tmdb:10"].firstSeenAt, "2026-08-10T09:00:00.000Z");
  assert.equal(catalog.episodes["tmdb-tv:20:season:2:episode:4"].ratings.imdb, "8.0");
  assert.deepEqual(mobileCatalogCounts(catalog), {
    movies: 1,
    series: 0,
    seasons: 0,
    episodes: 1,
    documentaries: 0
  });
});

test("catalogul păstrează 90 de zile de conținut și 28 de zile de episoade", () => {
  const catalog = emptyCatalog();
  catalog.movies.old = {
    firstSeenAt: "2026-04-01T09:00:00.000Z",
    movie: { releaseDate: "2026-04-01" }
  };
  catalog.movies.recent = {
    firstSeenAt: "2026-07-01T09:00:00.000Z",
    movie: { releaseDate: "2026-07-01" }
  };
  catalog.episodes.old = {
    firstSeenAt: "2026-07-01T09:00:00.000Z",
    episode: { episodeAirDate: "2026-07-01" }
  };
  catalog.episodes.recent = {
    firstSeenAt: "2026-07-20T09:00:00.000Z",
    episode: { episodeAirDate: "2026-07-20" }
  };

  const removed = pruneMobileCatalog(catalog, {
    now: new Date("2026-08-10T09:00:00.000Z"),
    retentionDays: 90,
    episodeRetentionDays: 28
  });

  assert.equal(removed.movies, 1);
  assert.equal(removed.episodes, 1);
  assert.deepEqual(Object.keys(catalog.movies), ["recent"]);
  assert.deepEqual(Object.keys(catalog.episodes), ["recent"]);
});
