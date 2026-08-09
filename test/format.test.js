import test from "node:test";
import assert from "node:assert/strict";
import { buildMovieEmbed } from "../src/format.js";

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
  assert.match(embed.description, /Trailer/);
});
