import fs from "node:fs/promises";
import path from "node:path";

const EMPTY_STATE = { version: 3, posted: {}, postedSeries: {}, postedSeasons: {} };

export async function loadState(filePath) {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return {
      version: 3,
      posted: parsed.posted && typeof parsed.posted === "object" ? parsed.posted : {},
      postedSeries: parsed.postedSeries && typeof parsed.postedSeries === "object" ? parsed.postedSeries : {},
      postedSeasons: parsed.postedSeasons && typeof parsed.postedSeasons === "object" ? parsed.postedSeasons : {}
    };
  } catch (error) {
    if (error.code === "ENOENT") return structuredClone(EMPTY_STATE);
    throw new Error(`Nu am putut citi starea botului: ${error.message}`);
  }
}

export async function saveState(filePath, state) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.tmp`;
  await fs.writeFile(tempPath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  await fs.rename(tempPath, filePath);
}

export function stateKey(tmdbId) {
  return `tmdb:${tmdbId}`;
}

export function seriesStateKey(tmdbId) {
  return `tmdb-tv:${tmdbId}`;
}

export function seasonStateKey(tmdbId, seasonNumber) {
  return `tmdb-tv:${tmdbId}:season:${seasonNumber}`;
}
