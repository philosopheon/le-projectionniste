import cron from "node-cron";
import { startApiServer, stopApiServer } from "./api.js";
import { config, validateConfig } from "./config.js";
import { publishWeekly, refreshRatings } from "./jobs.js";

validateConfig();

if (!cron.validate(config.publishCron)) {
  throw new Error(`PUBLISH_CRON nu este valid: ${config.publishCron}`);
}
if (!cron.validate(config.refreshCron)) {
  throw new Error(`REFRESH_CRON nu este valid: ${config.refreshCron}`);
}

const running = new Set();
const apiServer = await startApiServer(config);

async function runExclusive(name, job) {
  if (running.has(name)) {
    console.warn(`[${name}] O execuție este deja activă; această pornire a fost ignorată.`);
    return;
  }
  running.add(name);
  try {
    await job(config);
  } catch (error) {
    console.error(`[${name}] ${error.stack ?? error.message}`);
  } finally {
    running.delete(name);
  }
}

const publishTask = cron.schedule(
  config.publishCron,
  () => runExclusive("publicare", publishWeekly),
  { timezone: config.timezone }
);

const refreshTask = cron.schedule(
  config.refreshCron,
  () => runExclusive("actualizare", refreshRatings),
  { timezone: config.timezone }
);

console.log(`Le Projectionniste este activ. Fus orar: ${config.timezone}`);
console.log(`Publicare: ${config.publishCron} | Actualizare scoruri: ${config.refreshCron}`);
console.log(`Limbă Discord: ${config.outputLanguage} | TMDb: ${config.language} + ${config.fallbackLanguage}`);

if (config.runOnStart) {
  void runExclusive("publicare", publishWeekly);
}

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n${signal}: opresc Le Projectionniste.`);
  publishTask.stop();
  refreshTask.stop();
  await stopApiServer(apiServer);
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
