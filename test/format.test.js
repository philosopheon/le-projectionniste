import test from "node:test";
import assert from "node:assert/strict";
import {
  buildMovieEmbed,
  buildReturningSeasonEmbed,
  buildReturningSeasonsHeader,
  buildSeriesEmbed,
  buildSeriesHeader
} from "../src/format.js";

test("embed-ul include ratingurile și linkurile esențiale", () => {
  const embed = buildMovieEmbed({
    tmdbId: 1,
    imdbId: "tt1234567",
    title: "Film de test",
    originalTitle: "Test Film",
    overview: "Un sinopsis scurt.",
    releaseDate: "2026-08-14",
    runtime: 120,
    genres: ["Dramă"],
    posterUrl: "https://example.com/poster.jpg",
    trailerUrl: "https://youtube.com/watch?v=test",
    tmdbUrl: "https://www.themoviedb.org/movie/1"
  }, {
    imdb: "8.1",
    imdbVotes: "10,000",
    rottenTomatoes: "93%",
    metacritic: "80/100"
  }, { updatedAt: new Date("2026-08-08T10:00:00Z") });

  assert.match(embed.title, /Film de test/);
  assert.equal(embed.fields.find((field) => field.name.includes("IMDb")).value, "8.1/10 · 10,000 voturi");
  assert.equal(embed.fields.find((field) => field.name.includes("Rotten")).value, "93%");
  assert.equal(embed.fields.find((field) => field.name.includes("Metacritic")).value, "80/100");
  assert.match(embed.description, /Trailer/);
});

test("embed-ul TV include platforma, ratingurile și atribuirea JustWatch", () => {
  const series = {
    tmdbId: 2,
    imdbId: "tt7654321",
    title: "Serial de test",
    originalTitle: "Test Series",
    overview: "Un sinopsis pentru serial.",
    firstAirDate: "2026-08-14",
    episodeRuntime: 52,
    genres: ["Dramă"],
    posterUrl: "https://example.com/series.jpg",
    trailerUrl: "https://youtube.com/watch?v=series",
    tmdbUrl: "https://www.themoviedb.org/tv/2",
    networks: ["Test Network"],
    watchRegion: "RO",
    providers: {
      region: "RO",
      link: "https://www.themoviedb.org/tv/2/watch",
      subscription: ["Netflix"]
    }
  };
  const ratings = {
    imdb: "8.2",
    imdbVotes: "5,000",
    rottenTomatoes: "95%",
    metacritic: "81/100"
  };
  const embed = buildSeriesEmbed(series, ratings, { updatedAt: new Date("2026-08-08T10:00:00Z") });
  const header = buildSeriesHeader({ startDate: "2026-08-08", endDate: "2026-08-14" }, { watchRegion: "RO" });

  assert.match(embed.title, /Serial de test/);
  assert.equal(embed.fields.find((field) => field.name.includes("Disponibil")).value, "Netflix");
  assert.equal(embed.fields.find((field) => field.name.includes("IMDb")).value, "8.2/10 · 5,000 voturi");
  assert.match(embed.footer.text, /JustWatch/);
  assert.match(header, /România/);
  assert.match(header, /JustWatch/);
});

test("embed-ul sezonului nou separă premiera și etichetează scorurile serialului", () => {
  const season = {
    tmdbId: 2,
    imdbId: "tt7654321",
    title: "Serial de test",
    originalTitle: "Test Series",
    overview: "Un sinopsis pentru sezonul nou.",
    seriesFirstAirDate: "2021-04-10",
    seasonNumber: 3,
    seasonName: "The Final Chapter",
    seasonAirDate: "2026-08-14",
    episodeCount: 8,
    episodeRuntime: 52,
    genres: ["Dramă"],
    posterUrl: "https://example.com/season.jpg",
    trailerUrl: "https://youtube.com/watch?v=season",
    tmdbUrl: "https://www.themoviedb.org/tv/2/season/3",
    networks: ["Test Network"],
    watchRegion: "RO",
    providers: {
      region: "RO",
      link: "https://www.themoviedb.org/tv/2/watch",
      subscription: ["Max"]
    }
  };
  const ratings = {
    imdb: "8.4",
    imdbVotes: "25,000",
    rottenTomatoes: "94%",
    metacritic: "82/100"
  };
  const embed = buildReturningSeasonEmbed(season, ratings, {
    updatedAt: new Date("2026-08-08T10:00:00Z")
  });
  const header = buildReturningSeasonsHeader(
    { startDate: "2026-08-08", endDate: "2026-08-14" },
    { watchRegion: "RO" }
  );

  assert.match(embed.title, /Sezonul 3/);
  assert.equal(embed.fields.find((field) => field.name.includes("Disponibil")).value, "Max");
  assert.equal(embed.fields.find((field) => field.name === "⭐ IMDb (serial)").value, "8.4/10 · 25,000 voturi");
  assert.match(embed.fields.find((field) => field.name.includes("Premiera")).value, /14 august 2026/);
  assert.match(embed.footer.text, /Scoruri generale ale serialului/);
  assert.match(header, /Sezoanele noi/);
  assert.match(header, /serialului în ansamblu/);
});
