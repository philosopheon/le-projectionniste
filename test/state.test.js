import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  documentaryStateKey,
  episodeStateKey,
  loadState,
  saveState,
  seasonStateKey
} from "../src/state.js";

function emptyMobileCatalog() {
  return {
    updatedAt: null,
    movies: {},
    series: {},
    seasons: {},
    episodes: {},
    documentaries: {}
  };
}

test("starea se salvează atomic și se poate reciti", async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "le-projectionniste-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const file = path.join(directory, "data", "state.json");
  const state = {
    version: 6,
    posted: { "tmdb:1": { messageId: "abc" } },
    postedSeries: { "tmdb-tv:2": { messageId: "def" } },
    postedSeasons: { "tmdb-tv:2:season:3": { messageId: "ghi", seasonNumber: 3 } },
    postedEpisodes: { "tmdb-tv:2:season:3:episode:4": { messageId: "episode", episodeNumber: 4 } },
    postedDocumentaries: { "tmdb-documentary:movie:4": { messageId: "jkl", documentaryType: "movie" } },
    mobileCatalog: emptyMobileCatalog()
  };

  await saveState(file, state);
  assert.deepEqual(await loadState(file), state);
});

test("starea veche este migrată fără pierderea filmelor publicate", async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "le-projectionniste-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const file = path.join(directory, "state.json");
  await fs.writeFile(file, JSON.stringify({ version: 1, posted: { "tmdb:1": { messageId: "abc" } } }));

  assert.deepEqual(await loadState(file), {
    version: 6,
    posted: { "tmdb:1": { messageId: "abc" } },
    postedSeries: {},
    postedSeasons: {},
    postedEpisodes: {},
    postedDocumentaries: {},
    mobileCatalog: emptyMobileCatalog()
  });
});

test("starea v2 este migrată și cheia sezonului include numărul său", async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "le-projectionniste-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const file = path.join(directory, "state.json");
  await fs.writeFile(file, JSON.stringify({
    version: 2,
    posted: { "tmdb:1": { messageId: "abc" } },
    postedSeries: { "tmdb-tv:2": { messageId: "def" } }
  }));

  assert.deepEqual(await loadState(file), {
    version: 6,
    posted: { "tmdb:1": { messageId: "abc" } },
    postedSeries: { "tmdb-tv:2": { messageId: "def" } },
    postedSeasons: {},
    postedEpisodes: {},
    postedDocumentaries: {},
    mobileCatalog: emptyMobileCatalog()
  });
  assert.equal(seasonStateKey(2, 4), "tmdb-tv:2:season:4");
});

test("starea v3 este migrată și documentarele au chei distincte", async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "le-projectionniste-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const file = path.join(directory, "state.json");
  await fs.writeFile(file, JSON.stringify({
    version: 3,
    posted: {},
    postedSeries: { "tmdb-tv:20": { messageId: "series" } },
    postedSeasons: { "tmdb-tv:20:season:2": { messageId: "season" } }
  }));

  assert.deepEqual(await loadState(file), {
    version: 6,
    posted: {},
    postedSeries: { "tmdb-tv:20": { messageId: "series" } },
    postedSeasons: { "tmdb-tv:20:season:2": { messageId: "season" } },
    postedEpisodes: {},
    postedDocumentaries: {},
    mobileCatalog: emptyMobileCatalog()
  });
  assert.equal(documentaryStateKey("movie", 10), "tmdb-documentary:movie:10");
  assert.equal(documentaryStateKey("series", 20), "tmdb-documentary:tv:20");
  assert.equal(documentaryStateKey("season", 20, 3), "tmdb-documentary:tv:20:season:3");
});

test("starea v4 este migrată și cheia episodului include sezonul și episodul", async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "le-projectionniste-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const file = path.join(directory, "state.json");
  await fs.writeFile(file, JSON.stringify({
    version: 4,
    posted: {},
    postedSeries: {},
    postedSeasons: {},
    postedDocumentaries: { "tmdb-documentary:movie:4": { messageId: "doc" } }
  }));

  assert.deepEqual(await loadState(file), {
    version: 6,
    posted: {},
    postedSeries: {},
    postedSeasons: {},
    postedEpisodes: {},
    postedDocumentaries: { "tmdb-documentary:movie:4": { messageId: "doc" } },
    mobileCatalog: emptyMobileCatalog()
  });
  assert.equal(episodeStateKey(20, 3, 7), "tmdb-tv:20:season:3:episode:7");
});

test("starea v5 este migrată cu un catalog mobil gol", async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "le-projectionniste-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const file = path.join(directory, "state.json");
  await fs.writeFile(file, JSON.stringify({
    version: 5,
    posted: {},
    postedSeries: {},
    postedSeasons: {},
    postedEpisodes: {},
    postedDocumentaries: {}
  }));

  assert.deepEqual(await loadState(file), {
    version: 6,
    posted: {},
    postedSeries: {},
    postedSeasons: {},
    postedEpisodes: {},
    postedDocumentaries: {},
    mobileCatalog: emptyMobileCatalog()
  });
});
