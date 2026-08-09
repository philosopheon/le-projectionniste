import test from "node:test";
import assert from "node:assert/strict";
import {
  documentaryEditorialScore,
  editorialScore,
  episodeEditorialScore,
  isDocumentary,
  qualifiesDocumentaryForSelection,
  qualifiesEpisodeForSelection,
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

const completeEpisode = {
  ...completeSeries,
  seasonNumber: 3,
  episodeNumber: 6,
  episodeName: "The Weekly Chapter",
  episodeAirDate: "2026-08-13"
};

test("filtrul episoadelor acceptă doar episoadele 2+ cu platformă", () => {
  const episodeConfig = { requireStreamingProvider: true };
  assert.equal(qualifiesEpisodeForSelection(completeEpisode, episodeConfig), true);
  assert.equal(qualifiesEpisodeForSelection({ ...completeEpisode, episodeNumber: 1 }, episodeConfig), false);
  assert.equal(qualifiesEpisodeForSelection({ ...completeEpisode, episodeAirDate: null }, episodeConfig), false);
  assert.equal(qualifiesEpisodeForSelection({ ...completeEpisode, providers: { subscription: [] } }, episodeConfig), false);
});

test("clasamentul episoadelor favorizează numele, durata și scorurile disponibile", () => {
  const basic = episodeEditorialScore({
    ...completeEpisode,
    episodeName: null,
    episodeRuntime: null
  }, {});
  const strong = episodeEditorialScore(completeEpisode, {
    imdb: "8.7",
    imdbVotes: "90,000",
    rottenTomatoes: "97%"
  });
  assert.ok(strong > basic);
});

const completeDocumentary = {
  ...completeMovie,
  documentaryType: "movie",
  releaseDate: "2026-08-14",
  genreIds: [99],
  genres: ["Documentar"],
  providers: { subscription: ["Netflix"] }
};

test("filtrul documentarelor cere genul 99, metadate și streaming regional", () => {
  const documentaryConfig = {
    requireStreamingProvider: true,
    requireDocumentaryImdbId: false,
    documentaryMinRuntime: 40
  };
  assert.equal(isDocumentary(completeDocumentary), true);
  assert.equal(qualifiesDocumentaryForSelection(completeDocumentary, documentaryConfig), true);
  assert.equal(qualifiesDocumentaryForSelection({ ...completeDocumentary, genreIds: [18] }, documentaryConfig), false);
  assert.equal(qualifiesDocumentaryForSelection({ ...completeDocumentary, runtime: 25 }, documentaryConfig), false);
  assert.equal(qualifiesDocumentaryForSelection({ ...completeDocumentary, providers: { subscription: [] } }, documentaryConfig), false);
});

test("filtrul documentarelor acceptă docuserii noi și sezoane documentare 2+", () => {
  const documentaryConfig = { requireStreamingProvider: true };
  const docuseries = {
    ...completeSeries,
    documentaryType: "series",
    genreIds: [99]
  };
  const documentarySeason = {
    ...completeSeason,
    documentaryType: "season",
    genreIds: [99]
  };
  assert.equal(qualifiesDocumentaryForSelection(docuseries, documentaryConfig), true);
  assert.equal(qualifiesDocumentaryForSelection(documentarySeason, documentaryConfig), true);
  assert.equal(qualifiesDocumentaryForSelection({ ...documentarySeason, seasonNumber: 1 }, documentaryConfig), false);
});

test("clasamentul documentarelor favorizează platformele și scorurile disponibile", () => {
  const basic = documentaryEditorialScore(completeDocumentary, {});
  const strong = documentaryEditorialScore({
    ...completeDocumentary,
    providers: { subscription: ["Netflix", "Max"] }
  }, {
    imdb: "8.3",
    imdbVotes: "30,000",
    rottenTomatoes: "97%"
  });
  assert.ok(strong > basic);
});
