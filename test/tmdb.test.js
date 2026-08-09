import test from "node:test";
import assert from "node:assert/strict";
import {
  findReturningSeasonPremieres,
  findWeeklyEpisode,
  normalizeWatchProviders,
  TMDbClient
} from "../src/services/tmdb.js";

test("discover unește piețele și favorizează lansarea internațională", async () => {
  const client = new TMDbClient({ apiKey: "test", discoveryPages: 1, releaseMarkets: ["US", "FR"] });
  client.request = async (_path, params) => ({
    results: params.region === "US"
      ? [
          { id: 1, release_date: "2026-08-10", popularity: 20 },
          { id: 2, release_date: "2026-08-11", popularity: 40 }
        ]
      : [
          { id: 1, release_date: "2026-08-12", popularity: 20 },
          { id: 3, release_date: "2026-09-01", popularity: 100 }
        ]
  });

  const results = await client.discoverInternationalReleases({
    startDate: "2026-08-08",
    endDate: "2026-08-14"
  });
  assert.deepEqual(results.map((movie) => movie.id), [1, 2]);
  assert.deepEqual(results[0].releaseMarkets, ["FR", "US"]);
  assert.equal(results[0].release_date, "2026-08-10");
});

test("enrichMovie folosește limba de rezervă pentru sinopsis și trailer", async () => {
  const client = new TMDbClient({ apiKey: "test", language: "ro-RO", fallbackLanguage: "en-US" });
  client.details = async (_id, language) => language === "ro-RO"
    ? {
        title: "Film",
        original_title: "Movie",
        overview: "",
        runtime: 100,
        release_date: "2026-08-12",
        genres: [{ name: "Dramă" }],
        external_ids: { imdb_id: "tt123" },
        videos: { results: [] },
        poster_path: "/poster.jpg"
      }
    : {
        title: "Movie",
        original_title: "Movie",
        overview: "English overview",
        videos: { results: [{ site: "YouTube", type: "Trailer", official: true, key: "abc" }] }
      };

  const result = await client.enrichMovie({
    id: 10,
    title: "Film",
    release_date: "2026-08-12",
    releaseMarkets: ["FR", "RO"]
  });
  assert.equal(result.overview, "English overview");
  assert.equal(result.trailerUrl, "https://www.youtube.com/watch?v=abc");
  assert.equal(result.imdbId, "tt123");
  assert.deepEqual(result.releaseMarkets, ["FR", "RO"]);
});

test("enrichMovie păstrează ambele localizări în modul bilingv", async () => {
  const client = new TMDbClient({
    apiKey: "test",
    language: "en-US",
    fallbackLanguage: "ro-RO",
    includeSecondaryLanguage: true
  });
  const requestedLanguages = [];
  client.details = async (_id, language) => {
    requestedLanguages.push(language);
    return language === "en-US"
      ? {
          title: "Cinema Stories",
          original_title: "Cinema Stories",
          overview: "An English overview.",
          runtime: 90,
          release_date: "2026-08-12",
          genres: [{ id: 99, name: "Documentary" }],
          external_ids: { imdb_id: "tt5050" },
          videos: { results: [{ site: "YouTube", type: "Trailer", key: "test" }] }
        }
      : {
          title: "Povești din cinema",
          original_title: "Cinema Stories",
          overview: "Un sinopsis în română.",
          genres: [{ id: 99, name: "Documentar" }],
          external_ids: { imdb_id: "tt5050" },
          videos: { results: [] }
        };
  };

  const result = await client.enrichMovie({
    id: 50,
    release_date: "2026-08-12",
    releaseMarkets: ["RO"]
  });

  assert.deepEqual(requestedLanguages, ["en-US", "ro-RO"]);
  assert.equal(result.localizations.primary.overview, "An English overview.");
  assert.equal(result.localizations.secondary.overview, "Un sinopsis în română.");
  assert.deepEqual(result.localizations.primary.genres, ["Documentary"]);
  assert.deepEqual(result.localizations.secondary.genres, ["Documentar"]);
});

test("discoverDocumentaryMovies filtrează genul documentar și streamingul din România", async () => {
  const client = new TMDbClient({ apiKey: "test", discoveryPages: 1 });
  let request;
  client.request = async (path, params) => {
    request = { path, params };
    return {
      results: [
        { id: 40, release_date: "2026-08-12", genre_ids: [99], popularity: 20 },
        { id: 41, release_date: "2026-08-16", genre_ids: [99], popularity: 50 }
      ]
    };
  };

  const results = await client.discoverDocumentaryMovies({
    startDate: "2026-08-08",
    endDate: "2026-08-14",
    watchRegion: "RO",
    requireStreamingProvider: true
  });

  assert.deepEqual(results.map((movie) => movie.id), [40]);
  assert.equal(request.path, "/discover/movie");
  assert.equal(request.params.with_genres, "99");
  assert.equal(request.params.watch_region, "RO");
  assert.equal(request.params.with_watch_monetization_types, "flatrate");
  assert.equal(request.params["primary_release_date.gte"], "2026-08-08");
});

test("enrichDocumentaryMovie adaugă platformele regionale", async () => {
  const client = new TMDbClient({ apiKey: "test" });
  client.enrichMovie = async () => ({
    tmdbId: 40,
    imdbId: "tt4040",
    title: "Documentary",
    releaseDate: "2026-08-12",
    genreIds: [99]
  });
  client.getMovieAvailability = async () => ({
    region: "RO",
    link: "https://www.themoviedb.org/movie/40/watch",
    subscription: ["Netflix"],
    free: [],
    ads: [],
    rent: [],
    buy: []
  });

  const result = await client.enrichDocumentaryMovie({ id: 40 }, { watchRegion: "RO" });
  assert.equal(result.documentaryType, "movie");
  assert.equal(result.watchRegion, "RO");
  assert.deepEqual(result.providers.subscription, ["Netflix"]);
});

test("discoverNewSeries filtrează premierele și disponibilitatea regională", async () => {
  const client = new TMDbClient({ apiKey: "test", discoveryPages: 1 });
  let request;
  client.request = async (path, params) => {
    request = { path, params };
    return {
      results: [
        { id: 1, first_air_date: "2026-08-10", popularity: 20 },
        { id: 2, first_air_date: "2026-08-15", popularity: 100 }
      ]
    };
  };

  const results = await client.discoverNewSeries({
    startDate: "2026-08-08",
    endDate: "2026-08-14",
    watchRegion: "RO",
    requireStreamingProvider: true,
    genreId: 99
  });

  assert.deepEqual(results.map((series) => series.id), [1]);
  assert.equal(request.path, "/discover/tv");
  assert.equal(request.params.watch_region, "RO");
  assert.equal(request.params.with_watch_monetization_types, "flatrate");
  assert.equal(request.params["first_air_date.gte"], "2026-08-08");
  assert.equal(request.params.with_genres, "99");
});

test("discoverReturningSeries caută difuzări în fereastră și disponibilitate regională", async () => {
  const client = new TMDbClient({ apiKey: "test", discoveryPages: 1 });
  let request;
  client.request = async (path, params) => {
    request = { path, params };
    return { results: [{ id: 10, name: "Returning", popularity: 30 }] };
  };

  const results = await client.discoverReturningSeries({
    startDate: "2026-08-08",
    endDate: "2026-08-14",
    watchRegion: "RO",
    requireStreamingProvider: true,
    genreId: 99
  });

  assert.deepEqual(results.map((series) => series.id), [10]);
  assert.equal(request.path, "/discover/tv");
  assert.equal(request.params["air_date.gte"], "2026-08-08");
  assert.equal(request.params["air_date.lte"], "2026-08-14");
  assert.equal(request.params.watch_region, "RO");
  assert.equal(request.params.with_watch_monetization_types, "flatrate");
  assert.equal(request.params["first_air_date.gte"], undefined);
  assert.equal(request.params.with_genres, "99");
});

test("findReturningSeasonPremieres exclude sezonul 1 și sezoanele din afara ferestrei", () => {
  const seasons = findReturningSeasonPremieres([
    { season_number: 0, air_date: "2026-08-10" },
    { season_number: 1, air_date: "2026-08-11" },
    { season_number: 2, air_date: "2026-08-07" },
    { season_number: 3, air_date: "2026-08-14" },
    { season_number: 4, air_date: "2026-08-15" }
  ], { startDate: "2026-08-08", endDate: "2026-08-14" });

  assert.deepEqual(seasons.map((season) => season.season_number), [3]);
});

test("findWeeklyEpisode păstrează episoadele 2+ cu o cadență de aproximativ șapte zile", () => {
  const weekly = findWeeklyEpisode({
    last_episode_to_air: { episode_number: 4, air_date: "2026-08-05" },
    next_episode_to_air: {
      episode_number: 5,
      season_number: 2,
      air_date: "2026-08-12"
    }
  }, {
    startDate: "2026-08-09",
    endDate: "2026-08-15",
    requireWeeklyCadence: true
  });
  assert.equal(weekly.episode_number, 5);

  assert.equal(findWeeklyEpisode({
    last_episode_to_air: { episode_number: 8, air_date: "2026-07-12" },
    next_episode_to_air: { episode_number: 1, season_number: 3, air_date: "2026-08-12" }
  }, {
    startDate: "2026-08-09",
    endDate: "2026-08-15"
  }), null);

  assert.equal(findWeeklyEpisode({
    last_episode_to_air: { episode_number: 4, air_date: "2026-07-29" },
    next_episode_to_air: { episode_number: 5, season_number: 2, air_date: "2026-08-12" }
  }, {
    startDate: "2026-08-09",
    endDate: "2026-08-15"
  }), null);
});

test("normalizeWatchProviders sortează și elimină platformele duplicate", () => {
  const providers = normalizeWatchProviders({
    results: {
      RO: {
        link: "https://www.themoviedb.org/tv/1/watch",
        flatrate: [
          { provider_id: 2, provider_name: "Max", display_priority: 2 },
          { provider_id: 1, provider_name: "Netflix", display_priority: 1 },
          { provider_id: 1, provider_name: "Netflix", display_priority: 1 }
        ]
      }
    }
  }, "RO");

  assert.deepEqual(providers.subscription, ["Netflix", "Max"]);
  assert.equal(providers.region, "RO");
  assert.match(providers.link, /watch/);
});

test("enrichSeries folosește fallback-ul și include platformele din România", async () => {
  const client = new TMDbClient({ apiKey: "test", language: "ro-RO", fallbackLanguage: "en-US" });
  client.seriesDetails = async (_id, language) => language === "ro-RO"
    ? {
        name: "Serial",
        original_name: "Series",
        overview: "",
        first_air_date: "2026-08-12",
        episode_run_time: [50],
        number_of_seasons: 1,
        number_of_episodes: 8,
        genres: [{ name: "Dramă" }],
        networks: [{ name: "Netflix" }],
        external_ids: { imdb_id: "tt789" },
        videos: { results: [] },
        poster_path: "/series.jpg"
      }
    : {
        name: "Series",
        original_name: "Series",
        overview: "English series overview",
        videos: { results: [{ site: "YouTube", type: "Trailer", official: true, key: "series" }] }
      };
  client.getSeriesAvailability = async () => ({
    region: "RO",
    link: "https://www.themoviedb.org/tv/20/watch",
    subscription: ["Netflix"],
    free: [],
    ads: [],
    rent: [],
    buy: []
  });

  const result = await client.enrichSeries({
    id: 20,
    name: "Serial",
    first_air_date: "2026-08-12",
    popularity: 30
  }, { watchRegion: "RO" });

  assert.equal(result.overview, "English series overview");
  assert.equal(result.trailerUrl, "https://www.youtube.com/watch?v=series");
  assert.equal(result.imdbId, "tt789");
  assert.deepEqual(result.providers.subscription, ["Netflix"]);
  assert.equal(result.numberOfSeasons, 1);
});

test("enrichReturningSeasons combină sezonul localizat cu fallback și platforme", async () => {
  const client = new TMDbClient({ apiKey: "test", language: "ro-RO", fallbackLanguage: "en-US" });
  client.seriesDetails = async (_id, language) => language === "ro-RO"
    ? {
        name: "Serial",
        original_name: "Series",
        overview: "Sinopsis serial.",
        first_air_date: "2021-04-10",
        episode_run_time: [48],
        number_of_seasons: 3,
        genres: [{ name: "Dramă" }],
        networks: [{ name: "Max" }],
        external_ids: { imdb_id: "tt999" },
        videos: { results: [] },
        poster_path: "/series.jpg",
        seasons: [
          { season_number: 1, air_date: "2021-04-10", episode_count: 8 },
          { season_number: 3, name: "Sezonul 3", air_date: "2026-08-12", episode_count: 10, overview: "", poster_path: "/s3.jpg" }
        ]
      }
    : {
        name: "Series",
        original_name: "Series",
        overview: "Series overview.",
        first_air_date: "2021-04-10",
        videos: { results: [{ site: "YouTube", type: "Trailer", official: true, key: "returning" }] },
        seasons: [
          { season_number: 3, name: "The Third Chapter", air_date: "2026-08-12", episode_count: 10, overview: "Season overview." }
        ]
      };
  client.getSeriesAvailability = async () => ({
    region: "RO",
    link: "https://www.themoviedb.org/tv/30/watch",
    subscription: ["Max"],
    free: [],
    ads: [],
    rent: [],
    buy: []
  });

  const results = await client.enrichReturningSeasons({
    id: 30,
    name: "Serial",
    popularity: 40
  }, {
    startDate: "2026-08-08",
    endDate: "2026-08-14",
    watchRegion: "RO"
  });

  assert.equal(results.length, 1);
  assert.equal(results[0].seasonNumber, 3);
  assert.equal(results[0].seasonAirDate, "2026-08-12");
  assert.equal(results[0].overview, "Season overview.");
  assert.equal(results[0].posterUrl, "https://image.tmdb.org/t/p/w500/s3.jpg");
  assert.equal(results[0].trailerUrl, "https://www.youtube.com/watch?v=returning");
  assert.deepEqual(results[0].providers.subscription, ["Max"]);
  assert.equal(results[0].tmdbUrl, "https://www.themoviedb.org/tv/30/season/3");
});

test("enrichWeeklyEpisode păstrează episodul localizat, platformele și scorul serialului", async () => {
  const client = new TMDbClient({
    apiKey: "test",
    language: "en-US",
    fallbackLanguage: "ro-RO",
    includeSecondaryLanguage: true
  });
  client.seriesDetails = async (_id, language) => language === "en-US"
    ? {
        name: "Weekly Stories",
        original_name: "Weekly Stories",
        overview: "Series overview.",
        first_air_date: "2024-01-01",
        episode_run_time: [48],
        genres: [{ id: 18, name: "Drama" }],
        networks: [{ name: "Test Network" }],
        external_ids: { imdb_id: "tt3030303" },
        videos: { results: [{ site: "YouTube", type: "Trailer", official: true, key: "weekly" }] },
        poster_path: "/weekly.jpg",
        last_episode_to_air: { episode_number: 4, season_number: 2, air_date: "2026-08-05" },
        next_episode_to_air: {
          episode_number: 5,
          season_number: 2,
          air_date: "2026-08-12",
          name: "The Fifth Night",
          overview: "The weekly story continues.",
          runtime: 51
        }
      }
    : {
        name: "Povești săptămânale",
        original_name: "Weekly Stories",
        overview: "Sinopsisul serialului.",
        first_air_date: "2024-01-01",
        genres: [{ id: 18, name: "Dramă" }],
        external_ids: { imdb_id: "tt3030303" },
        videos: { results: [] },
        last_episode_to_air: { episode_number: 4, season_number: 2, air_date: "2026-08-05" },
        next_episode_to_air: {
          episode_number: 5,
          season_number: 2,
          air_date: "2026-08-12",
          name: "A cincea noapte",
          overview: "Povestea săptămânală continuă.",
          runtime: 51
        }
      };
  client.getSeriesAvailability = async () => ({
    region: "RO",
    link: "https://www.themoviedb.org/tv/30/watch",
    subscription: ["HBO Max"],
    free: [],
    ads: [],
    rent: [],
    buy: []
  });

  const result = await client.enrichWeeklyEpisode({
    id: 30,
    name: "Weekly Stories",
    popularity: 50
  }, {
    startDate: "2026-08-09",
    endDate: "2026-08-15",
    watchRegion: "RO",
    requireWeeklyCadence: true
  });

  assert.equal(result.seasonNumber, 2);
  assert.equal(result.episodeNumber, 5);
  assert.equal(result.episodeAirDate, "2026-08-12");
  assert.equal(result.episodeName, "The Fifth Night");
  assert.equal(result.localizations.secondary.episodeName, "A cincea noapte");
  assert.equal(result.episodeRuntime, 51);
  assert.deepEqual(result.providers.subscription, ["HBO Max"]);
  assert.match(result.tmdbUrl, /season\/2\/episode\/5/);
});
