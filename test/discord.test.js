import test from "node:test";
import assert from "node:assert/strict";
import { DiscordWebhookClient } from "../src/services/discord.js";

test("webhook-ul publică și editează mesaje fără mențiuni", async (t) => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), options, body: JSON.parse(options.body) });
    return new Response(JSON.stringify({ id: "message-1" }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const client = new DiscordWebhookClient({
    webhookUrl: "https://discord.com/api/webhooks/123/token",
    username: "Le Projectionniste"
  });

  await client.sendEmbed({ title: "Test" });
  await client.editEmbed("message-1", { title: "Test actualizat" });

  assert.match(requests[0].url, /wait=true/);
  assert.deepEqual(requests[0].body.allowed_mentions, { parse: [] });
  assert.equal(requests[0].body.username, "Le Projectionniste");
  assert.match(requests[1].url, /\/messages\/message-1$/);
  assert.equal(requests[1].options.method, "PATCH");
  assert.equal(requests[1].body.username, undefined);
});
