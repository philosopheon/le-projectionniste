import test from "node:test";
import assert from "node:assert/strict";
import {
  editorialScore,
  qualifiesForSelection,
  qualifiesReturningSeasonForSelection,
  qualifiesSeriesForSelection,
  returningSeasonEditorialScore,
  seriesEditorialScore
} from "../src/jobs.js";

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

const completeSeries = {
  imdbId: "tt7654321",
  posterUrl: "https://example.com/series.jpg",
  overview: "Un serial complet documentat.",
  firstAirDate: "2026-08-14",
  numberOfSeasons: 1,
  episodeRuntime: 50,
  trailerUrl: "https://youtube.com/watch?v=series",
  popularity: 30,
  providers: { subscription: ["Netflix"] }
};

test("filtrul TV păstrează numai seriale noi cu platformă disponibilă", () => {
  assert.equal(qualifiesSeriesForSelection(completeSeries, { requireStreamingProvider: true }), true);
  assert.equal(qualifiesSeriesForSelection({ ...completeSeries, numberOfSeasons: 2 }, { requireStreamingProvider: true }), false);
  assert.equal(qualifiesSeriesForSelection({ ...completeSeries, providers: { subscription: [] } }, { requireStreamingProvider: true }), false);
  assert.equal(qualifiesSeriesForSelection({ ...completeSeries, posterUrl: null }, { requireStreamingProvider: true }), false);
});

test("clasamentul TV favorizează platformele și ratingurile disponibile", () => {
  const basic = seriesEditorialScore({ ...completeSeries, providers: { subscription: ["Netflix"] } }, {});
  const strong = seriesEditorialScore({
    ...completeSeries,
    providers: { subscription: ["Netflix", "Max"] }
  }, {
    imdb: "8.0",
    imdbVotes: "20,000",
    rottenTomatoes: "92%"
  });
  assert.ok(strong > basic);
});

const completeSeason = {
  ...completeSeries,
  seriesFirstAirDate: "2021-04-10",
  seasonNumber: 3,
  seasonName: "A treia etapă",
  seasonAirDate: "2026-08-14",
  episodeCount: 8
};

test("filtrul pentru sezoane păstrează numai premierele sezonului 2+ cu platformă", () => {
  assert.equal(qualifiesReturningSeasonForSelection(completeSeason, { requireStreamingProvider: true }), true);
  assert.equal(qualifiesReturningSeasonForSelection({ ...completeSeason, seasonNumber: 1 }, { requireStreamingProvider: true }), false);
  assert.equal(qualifiesReturningSeasonForSelection({ ...completeSeason, seasonAirDate: null }, { requireStreamingProvider: true }), false);
  assert.equal(qualifiesReturningSeasonForSelection({ ...completeSeason, providers: { subscription: [] } }, { requireStreamingProvider: true }), false);
});

test("clasamentul sezoanelor favorizează metadatele și scorurile disponibile", () => {
  const basic = returningSeasonEditorialScore({ ...completeSeason, episodeCount: null }, {});
  const strong = returningSeasonEditorialScore(completeSeason, {
    imdb: "8.5",
    imdbVotes: "80,000",
    rottenTomatoes: "96%"
  });
  assert.ok(strong > basic);
});
