import { config, validateConfig } from "./config.js";
import { preview, previewSeries, publishWeekly, publishWeeklySeries, refreshRatings } from "./jobs.js";

const command = process.argv[2] ?? "preview";

try {
  if (command === "preview") {
    validateConfig({ requireDiscord: false });
    await preview(config);
  } else if (command === "preview-tv") {
    validateConfig({ requireDiscord: false });
    await previewSeries(config);
  } else if (command === "publish") {
    validateConfig();
    await publishWeekly(config);
  } else if (command === "publish-tv") {
    validateConfig();
    await publishWeeklySeries(config);
  } else if (command === "refresh") {
    validateConfig();
    await refreshRatings(config);
  } else {
    throw new Error(`Comandă necunoscută: ${command}. Folosește preview, preview-tv, publish, publish-tv sau refresh.`);
  }
} catch (error) {
  console.error(`Eroare: ${error.message}`);
  process.exitCode = 1;
}
