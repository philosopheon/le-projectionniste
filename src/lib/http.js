import { setTimeout as sleep } from "node:timers/promises";

export async function fetchJson(url, options = {}) {
  const {
    retries = 3,
    timeoutMs = 15_000,
    retryBaseMs = 750,
    ...fetchOptions
  } = options;

  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        ...fetchOptions,
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          accept: "application/json",
          "user-agent": "Le-Projectionniste/0.2.2",
          ...(fetchOptions.headers ?? {})
        }
      });

      if (response.ok) {
        return await response.json();
      }

      const body = await response.text();
      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt === retries) {
        throw new Error(`HTTP ${response.status} pentru ${new URL(url).hostname}: ${body.slice(0, 300)}`);
      }

      const retryAfter = Number(response.headers.get("retry-after"));
      await sleep(Number.isFinite(retryAfter) ? retryAfter * 1000 : retryBaseMs * 2 ** attempt);
    } catch (error) {
      lastError = error;
      if (attempt === retries) break;
      await sleep(retryBaseMs * 2 ** attempt);
    }
  }
  throw lastError ?? new Error("Cererea HTTP a eșuat.");
}

export { sleep };
