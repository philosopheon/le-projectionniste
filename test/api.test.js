import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { buildPublicFeed, startApiServer, stopApiServer } from "../src/api.js";
import { saveState } from "../src/state.js";

function sampleState() {
  return {
    version: 5,
    posted: {
      "tmdb:10": {
        tmdbId: 10,
        imdbId: "tt0000010",
        messageId: "discord-secret-message-id",
        postedAt: "2026-08-09T12:00:00.000Z",
        ratings: {
          imdb: "8.2",
          imdbVotes: "12,345",
          rottenTomatoes: "91%",
          metacritic: "76/100"
        },
        movie: {
          tmdbId: 10,
          imdbId: "tt0000010",
          title: "The Published Film",
          originalTitle: "The Published Film",
          originalLanguage: "ja",
          overview: "A film already published on Discord.",
          releaseDate: "2026-08-12",
          posterUrl: "https://image.tmdb.org/t/p/w500/published.jpg",
          trailerUrl: "https://www.youtube.com/watch?v=published",
          tmdbUrl: "https://www.themoviedb.org/movie/10",
          genres: ["Drama"],
          localizations: {
            primary: {
              title: "The Published Film",
              overview: "A film already published on Discord.",
              genres: ["Drama"]
            },
            secondary: {
              title: "Filmul publicat",
              overview: "Un film deja publicat pe Discord.",
              genres: ["Dramă"]
            }
          }
        }
      }
    },
    postedSeries: {
      "tmdb-tv:20": {
        tmdbId: 20,
        messageId: "another-private-id",
        postedAt: "2026-08-09T13:00:00.000Z",
        ratings: { imdb: "7.8" },
        series: {
          tmdbId: 20,
          title: "The Published Series",
          firstAirDate: "2026-08-10",
          posterUrl: "https://image.tmdb.org/t/p/w500/series.jpg",
          tmdbUrl: "https://www.themoviedb.org/tv/20",
          genres: ["Mystery"],
          providers: { region: "RO", subscription: ["Netflix"] }
        }
      }
    },
    postedSeasons: {},
    postedEpisodes: {
      "tmdb-tv:20:season:2:episode:5": {
        tmdbId: 20,
        imdbId: "tt0000020",
        postedAt: "2026-08-09T14:00:00.000Z",
        ratings: { imdb: "8.1" },
        episode: {
          tmdbId: 20,
          imdbId: "tt0000020",
          title: "The Published Series",
          firstAirDate: "2024-01-01",
          seasonNumber: 2,
          episodeNumber: 5,
          episodeName: "The Fifth Night",
          episodeAirDate: "2026-08-12",
          posterUrl: "https://image.tmdb.org/t/p/w500/episode.jpg",
          tmdbUrl: "https://www.themoviedb.org/tv/20/season/2/episode/5",
          genres: ["Mystery"],
          providers: { region: "RO", subscription: ["Netflix"] },
          localizations: {
            primary: {
              language: "en-US",
              title: "The Published Series",
              episodeName: "The Fifth Night"
            },
            secondary: {
              language: "ro-RO",
              title: "Serialul publicat",
              episodeName: "A cincea noapte"
            }
          }
        }
      }
    },
    postedDocumentaries: {}
  };
}

test("fluxul public expune selecția și posterele fără date Discord private", () => {
  const feed = buildPublicFeed(sampleState());

  assert.equal(feed.society, "Les Cinephiles");
  assert.equal(feed.count, 3);
  assert.equal(feed.releases[0].kind, "episode");
  assert.equal(feed.categories.movies[0].posterUrl, "https://image.tmdb.org/t/p/w500/published.jpg");
  assert.equal(feed.categories.movies[0].titleSecondary, "Filmul publicat");
  assert.equal(feed.categories.movies[0].originalLanguage, "ja");
  assert.deepEqual(feed.categories.series[0].platforms, ["Netflix"]);
  assert.equal(feed.categories.episodes[0].episodeNumber, 5);
  assert.match(feed.categories.episodes[0].subtitle, /S02E05/);
  assert.match(feed.categories.episodes[0].subtitle, /The Fifth Night/);
  assert.equal(feed.categories.movies[0].ratings.rottenTomatoes, "91%");
  assert.equal(JSON.stringify(feed).includes("discord-secret-message-id"), false);
  assert.equal("messageId" in feed.categories.movies[0], false);
});

test("API-ul servește health și lista persistentă cu CORS", async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "le-projectionniste-api-"));
  const stateFile = path.join(directory, "state.json");
  await saveState(stateFile, sampleState());

  const server = await startApiServer({
    apiEnabled: true,
    port: 0,
    apiCorsOrigin: "*",
    apiMaxItems: 50,
    stateFile
  });
  t.after(async () => {
    await stopApiServer(server);
    await fs.rm(directory, { recursive: true, force: true });
  });
  const { port } = server.address();

  const healthResponse = await fetch(`http://127.0.0.1:${port}/health`);
  assert.equal(healthResponse.status, 200);
  assert.equal((await healthResponse.json()).status, "ok");

  const releasesResponse = await fetch(`http://127.0.0.1:${port}/api/v1/releases`);
  assert.equal(releasesResponse.status, 200);
  assert.equal(releasesResponse.headers.get("access-control-allow-origin"), "*");
  const feed = await releasesResponse.json();
  assert.equal(feed.count, 3);
  assert.equal(feed.categories.movies[0].title, "The Published Film");

  const missingResponse = await fetch(`http://127.0.0.1:${port}/missing`);
  assert.equal(missingResponse.status, 404);
});
