import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDocumentaryEmbed,
  buildDocumentariesHeader,
  buildEpisodeEmbed,
  buildEpisodesHeader,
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

test("cardul episodului săptămânal include codul, platforma și scorurile serialului", () => {
  const episode = {
    tmdbId: 30,
    imdbId: "tt3030303",
    title: "Weekly Stories",
    originalTitle: "Weekly Stories",
    overview: "The weekly story continues.",
    firstAirDate: "2024-01-01",
    seasonNumber: 2,
    episodeNumber: 5,
    episodeName: "The Fifth Night",
    episodeAirDate: "2026-08-12",
    episodeRuntime: 51,
    genres: ["Drama"],
    posterUrl: "https://example.com/weekly.jpg",
    trailerUrl: "https://youtube.com/watch?v=weekly",
    tmdbUrl: "https://www.themoviedb.org/tv/30/season/2/episode/5",
    networks: ["Test Network"],
    watchRegion: "RO",
    providers: {
      region: "RO",
      link: "https://www.themoviedb.org/tv/30/watch",
      subscription: ["HBO Max"]
    },
    localizations: {
      primary: {
        language: "en-US",
        title: "Weekly Stories",
        overview: "The weekly story continues.",
        genres: ["Drama"],
        episodeName: "The Fifth Night"
      },
      secondary: {
        language: "ro-RO",
        title: "Povești săptămânale",
        overview: "Povestea săptămânală continuă.",
        genres: ["Dramă"],
        episodeName: "A cincea noapte"
      }
    }
  };
  const embed = buildEpisodeEmbed(episode, {
    imdb: "8.6",
    imdbVotes: "40,000",
    rottenTomatoes: "95%",
    metacritic: "82/100"
  }, {
    outputLanguage: "bilingual",
    updatedAt: new Date("2026-08-08T10:00:00Z")
  });
  const header = buildEpisodesHeader(
    { startDate: "2026-08-09", endDate: "2026-08-15" },
    { watchRegion: "RO", outputLanguage: "bilingual" }
  );

  assert.match(embed.title, /S02E05/);
  assert.match(embed.fields.find((field) => field.name.includes("Episode")).value, /The Fifth Night/);
  assert.equal(embed.fields.find((field) => field.name.includes("Available")).value, "HBO Max");
  assert.equal(embed.fields.find((field) => field.name.includes("IMDb")).value, "8.6/10 · 40,000 votes / voturi");
  assert.match(embed.footer.text, /JustWatch/);
  assert.match(header, /New weekly episodes/);
  assert.match(header, /Episoadele noi ale săptămânii/);
  assert.match(header, /Episode 1/);
});

test("secțiunea documentarelor include tipul, platforma și atribuirea JustWatch", () => {
  const documentary = {
    tmdbId: 40,
    imdbId: "tt4040404",
    documentaryType: "movie",
    title: "Documentar de test",
    originalTitle: "Test Documentary",
    overview: "Un documentar despre cinema.",
    releaseDate: "2026-08-14",
    runtime: 95,
    genres: ["Documentar"],
    genreIds: [99],
    posterUrl: "https://example.com/documentary.jpg",
    trailerUrl: "https://youtube.com/watch?v=documentary",
    tmdbUrl: "https://www.themoviedb.org/movie/40",
    watchRegion: "RO",
    providers: {
      region: "RO",
      link: "https://www.themoviedb.org/movie/40/watch",
      subscription: ["Netflix"]
    }
  };
  const ratings = {
    imdb: "8.0",
    imdbVotes: "2,000",
    rottenTomatoes: "91%",
    metacritic: "78/100"
  };
  const embed = buildDocumentaryEmbed(documentary, ratings, {
    updatedAt: new Date("2026-08-08T10:00:00Z")
  });
  const header = buildDocumentariesHeader(
    { startDate: "2026-08-08", endDate: "2026-08-14" },
    { watchRegion: "RO" }
  );

  assert.match(embed.title, /Documentar de test/);
  assert.equal(embed.fields.find((field) => field.name === "🎞️ Tip").value, "Film documentar");
  assert.equal(embed.fields.find((field) => field.name.includes("Disponibil")).value, "Netflix");
  assert.equal(embed.fields.find((field) => field.name === "⭐ IMDb").value, "8.0/10 · 2,000 voturi");
  assert.match(embed.footer.text, /JustWatch/);
  assert.match(header, /Documentarele noi/);
  assert.match(header, /România/);
});

test("cardul unui sezon documentar marchează scorurile ca generale ale seriei", () => {
  const season = {
    tmdbId: 41,
    imdbId: "tt4141414",
    documentaryType: "season",
    title: "Planet Test",
    originalTitle: "Planet Test",
    overview: "Un nou sezon documentar.",
    seriesFirstAirDate: "2020-01-10",
    seasonNumber: 2,
    seasonName: "Oceans",
    seasonAirDate: "2026-08-12",
    episodeCount: 6,
    episodeRuntime: 50,
    genres: ["Documentar"],
    genreIds: [99],
    tmdbUrl: "https://www.themoviedb.org/tv/41/season/2",
    providers: { region: "RO", subscription: ["Disney Plus"] },
    watchRegion: "RO"
  };
  const embed = buildDocumentaryEmbed(season, { imdb: "8.6" }, {
    updatedAt: new Date("2026-08-08T10:00:00Z")
  });

  assert.match(embed.title, /Sezonul 2/);
  assert.equal(embed.fields.find((field) => field.name === "⭐ IMDb (serie)").value, "8.6/10");
  assert.match(embed.footer.text, /seria în ansamblu/);
});

test("modul bilingv afișează engleza și româna în același card Discord", () => {
  const documentary = {
    tmdbId: 50,
    imdbId: "tt5050505",
    documentaryType: "season",
    title: "Cinema Stories",
    originalTitle: "Cinema Stories",
    overview: "A season about cinema.",
    seriesFirstAirDate: "2020-01-10",
    seasonNumber: 3,
    seasonName: "New Screens",
    seasonAirDate: "2026-08-12",
    episodeCount: 6,
    episodeRuntime: 48,
    genres: ["Documentary"],
    genreIds: [99],
    tmdbUrl: "https://www.themoviedb.org/tv/50/season/3",
    providers: { region: "RO", subscription: ["HBO Max"] },
    watchRegion: "RO",
    localizations: {
      primary: {
        language: "en-US",
        title: "Cinema Stories",
        overview: "A new season exploring the history of cinema.",
        genres: ["Documentary"],
        seasonName: "New Screens"
      },
      secondary: {
        language: "ro-RO",
        title: "Povești din cinema",
        overview: "Un nou sezon despre istoria cinematografiei.",
        genres: ["Documentar"],
        seasonName: "Ecrane noi"
      }
    }
  };
  const embed = buildDocumentaryEmbed(documentary, {
    imdb: "8.4",
    imdbVotes: "12,000"
  }, {
    outputLanguage: "bilingual",
    updatedAt: new Date("2026-08-08T10:00:00Z")
  });
  const header = buildDocumentariesHeader(
    { startDate: "2026-08-09", endDate: "2026-08-15" },
    { watchRegion: "RO", outputLanguage: "bilingual" }
  );

  assert.match(embed.title, /Cinema Stories/);
  assert.match(embed.title, /Season 3 \/ Sezonul 3/);
  assert.match(embed.description, /English/);
  assert.match(embed.description, /A new season exploring/);
  assert.match(embed.description, /Română/);
  assert.match(embed.description, /Un nou sezon/);
  assert.match(embed.fields.find((field) => field.name.includes("Genres")).value, /Documentary/);
  assert.match(embed.fields.find((field) => field.name.includes("Genres")).value, /Documentar/);
  assert.equal(embed.fields.find((field) => field.name.includes("IMDb")).value, "8.4/10 · 12,000 votes / voturi");
  assert.match(header, /New documentaries of the week/);
  assert.match(header, /Documentarele noi ale săptămânii/);
  assert.match(header, /August 9, 2026/);
  assert.match(header, /9 august 2026/);
});
