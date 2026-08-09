import { sleep } from "../lib/http.js";

export class DiscordWebhookClient {
  constructor({ webhookUrl, username = "Le Projectionniste", avatarUrl = "" }) {
    this.webhookUrl = webhookUrl.replace(/\/$/, "");
    this.username = username;
    this.avatarUrl = avatarUrl;
  }

  payload(data) {
    return {
      username: this.username,
      ...(this.avatarUrl ? { avatar_url: this.avatarUrl } : {}),
      allowed_mentions: { parse: [] },
      ...data
    };
  }

  async request(url, { method = "POST", body } = {}) {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const response = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15_000)
      });

      if (response.ok) {
        const text = await response.text();
        return text ? JSON.parse(text) : null;
      }

      const text = await response.text();
      let parsed;
      try { parsed = JSON.parse(text); } catch { parsed = {}; }
      if (response.status === 429 && attempt < 3) {
        await sleep(Math.ceil(Number(parsed.retry_after ?? 1) * 1000));
        continue;
      }
      throw new Error(`Discord webhook HTTP ${response.status}: ${text.slice(0, 300)}`);
    }
    throw new Error("Discord webhook a depășit limita de reîncercări.");
  }

  async sendText(content) {
    const url = new URL(this.webhookUrl);
    url.searchParams.set("wait", "true");
    return this.request(url, { body: this.payload({ content }) });
  }

  async sendEmbed(embed) {
    const url = new URL(this.webhookUrl);
    url.searchParams.set("wait", "true");
    return this.request(url, { body: this.payload({ embeds: [embed] }) });
  }

  async editEmbed(messageId, embed) {
    const url = new URL(`${this.webhookUrl}/messages/${messageId}`);
    return this.request(url, {
      method: "PATCH",
      body: { allowed_mentions: { parse: [] }, embeds: [embed] }
    });
  }
}
