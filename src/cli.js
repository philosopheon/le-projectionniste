import { config, validateConfig } from "./config.js";
import {
  backfillFeed,
  preview,
  previewDocumentaries,
  previewSeries,
  publishWeekly,
  publishWeeklyDocumentaries,
  publishWeeklySeries,
  republishWeekly,
  republishWeeklyDocumentaries,
  republishWeeklySeries,
  refreshMobileCatalog,
  refreshRatings
} from "./jobs.js";

const command = process.argv[2] ?? "preview";

try {
  if (command === "preview") {
    validateConfig({ requireDiscord: false });
    await preview(config);
  } else if (command === "preview-tv") {
    validateConfig({ requireDiscord: false });
    await previewSeries(config);
  } else if (command === "preview-docs") {
    validateConfig({ requireDiscord: false });
    await previewDocumentaries(config);
  } else if (command === "publish") {
    validateConfig();
    await publishWeekly(config);
  } else if (command === "publish-tv") {
    validateConfig();
    await publishWeeklySeries(config);
  } else if (command === "publish-docs") {
    validateConfig();
    await publishWeeklyDocumentaries(config);
  } else if (command === "republish") {
    validateConfig();
    await republishWeekly(config);
  } else if (command === "republish-tv") {
    validateConfig();
    await republishWeeklySeries(config);
  } else if (command === "republish-docs") {
    validateConfig();
    await republishWeeklyDocumentaries(config);
  } else if (command === "refresh") {
    validateConfig();
    await refreshRatings(config);
  } else if (command === "backfill-feed") {
    validateConfig({ requireDiscord: false });
    await backfillFeed(config);
  } else if (command === "refresh-mobile-feed") {
    validateConfig({ requireDiscord: false });
    await refreshMobileCatalog(config);
  } else {
    throw new Error(`Comandă necunoscută: ${command}. Folosește preview, preview-tv, preview-docs, publish, publish-tv, publish-docs, republish, republish-tv, republish-docs, refresh, backfill-feed sau refresh-mobile-feed.`);
  }
} catch (error) {
  console.error(`Eroare: ${error.message}`);
  process.exitCode = 1;
}
