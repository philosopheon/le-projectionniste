import { config, validateConfig } from "./config.js";
import { preview, publishWeekly, refreshRatings } from "./jobs.js";

const command = process.argv[2] ?? "preview";

try {
  if (command === "preview") {
    validateConfig({ requireDiscord: false });
    await preview(config);
  } else if (command === "publish") {
    validateConfig();
    await publishWeekly(config);
  } else if (command === "refresh") {
    validateConfig();
    await refreshRatings(config);
  } else {
    throw new Error(`Comandă necunoscută: ${command}. Folosește preview, publish sau refresh.`);
  }
} catch (error) {
  console.error(`Eroare: ${error.message}`);
  process.exitCode = 1;
}
