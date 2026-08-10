import cron from "node-cron";
import { startApiServer, stopApiServer } from "./api.js";
import { config, validateConfig } from "./config.js";
import { publishWeekly, refreshMobileCatalog, refreshRatings } from "./jobs.js";

validateConfig();

if (!cron.validate(config.publishCron)) {
  throw new Error(`PUBLISH_CRON nu este valid: ${config.publishCron}`);
}
if (!cron.validate(config.refreshCron)) {
  throw new Error(`REFRESH_CRON nu este valid: ${config.refreshCron}`);
}
if (config.mobileCatalogEnabled && !cron.validate(config.mobileCatalogCron)) {
  throw new Error(`MOBILE_CATALOG_CRON nu este valid: ${config.mobileCatalogCron}`);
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

const catalogTask = config.mobileCatalogEnabled
  ? cron.schedule(
      config.mobileCatalogCron,
      () => runExclusive("catalog mobil", refreshMobileCatalog),
      { timezone: config.timezone }
    )
  : null;

console.log(`Le Projectionniste este activ. Fus orar: ${config.timezone}`);
console.log(`Publicare: ${config.publishCron} | Actualizare scoruri: ${config.refreshCron}`);
console.log(
  config.mobileCatalogEnabled
    ? `Catalog mobil: ${config.mobileCatalogCron}`
    : "Catalogul mobil zilnic este dezactivat."
);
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
  catalogTask?.stop();
  await stopApiServer(apiServer);
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
