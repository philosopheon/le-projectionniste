import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { loadState, saveState } from "../src/state.js";

test("starea se salvează atomic și se poate reciti", async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "le-projectionniste-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const file = path.join(directory, "data", "state.json");
  const state = {
    version: 2,
    posted: { "tmdb:1": { messageId: "abc" } },
    postedSeries: { "tmdb-tv:2": { messageId: "def" } }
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
    version: 2,
    posted: { "tmdb:1": { messageId: "abc" } },
    postedSeries: {}
  });
});
