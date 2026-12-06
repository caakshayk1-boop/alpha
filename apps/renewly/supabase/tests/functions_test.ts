import { regexCandidate, validateCandidate } from "../functions/_shared/extract.ts";
import { endpoint, exact, HttpError, jsonBody } from "../functions/_shared/http.ts";
import { verifyWebhook } from "../functions/_shared/webhook.ts";

function assert(value: unknown, message = "assertion failed"): asserts value { if (!value) throw new Error(message); }
function equal(a: unknown, b: unknown) { assert(JSON.stringify(a) === JSON.stringify(b)); }
async function rejects(run: () => unknown | Promise<unknown>) { let rejected = false; try { await run(); } catch { rejected = true; } assert(rejected); }

Deno.test("numeric dates require a selection; no guessed money", () => {
  const result = regexCandidate("Insurance\nExpires 03/04/2027\nUSD 19.99");
  equal(result.expiresAt, null); equal(result.dateOptions, ["2027-03-04", "2027-04-03"]);
  equal(result.amountMinor, null); equal(result.requiresConfirmation, true);
});
Deno.test("valid ISO leap dates only; multiple dates not selected", () => {
  equal(regexCandidate("Expires 2028-02-29").expiresAt, "2028-02-29");
  equal(regexCandidate("Expires 2027-02-29").expiresAt, null);
  equal(regexCandidate("2028-02-29 and 2028-03-01").expiresAt, null);
});
Deno.test("model output cannot disable confirmation, inject fields or unsafe money", async () => {
  const valid = regexCandidate("Test 2027-01-01");
  await rejects(() => validateCandidate({ ...valid, requiresConfirmation: false }));
  await rejects(() => validateCandidate({ ...valid, tier: "plus" }));
  await rejects(() => validateCandidate({ ...valid, amountMinor: Number.MAX_SAFE_INTEGER + 1, currency: "USD" }));
  await rejects(() => validateCandidate({ ...valid, expiresAt: "2027-02-30" }));
});
Deno.test("strict body shape, JSON type and streaming size limit", async () => {
  await rejects(() => exact({ userId: "victim" }, ["text"]));
  await rejects(() => jsonBody(new Request("https://test", { method: "POST", body: "{}" })));
  await rejects(() => jsonBody(new Request("https://test", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: "x".repeat(70000) }) })));
});
Deno.test("CORS allowlist denies unknown origins and methods", async () => {
  Deno.env.set("ALLOWED_ORIGINS", "https://renewly.example");
  const fn = endpoint(() => Promise.resolve({ ok: true }));
  equal((await fn(new Request("https://test", { method: "POST", headers: { Origin: "https://evil.example" } }))).status, 403);
  const preflight = await fn(new Request("https://test", { method: "OPTIONS", headers: { Origin: "https://renewly.example" } }));
  equal(preflight.status, 204); equal(preflight.headers.get("Access-Control-Allow-Origin"), "https://renewly.example");
  equal((await fn(new Request("https://test"))).status, 405);
  Deno.env.delete("ALLOWED_ORIGINS");
  equal((await fn(new Request("https://test", { method: "POST" }))).status, 503);
});
Deno.test("unexpected exceptions never disclose private error content", async () => {
  const fn = endpoint(() => Promise.reject(new Error("private invoice and JWT")), false);
  const response = await fn(new Request("https://test", { method: "POST" }));
  equal(response.status, 500); equal(await response.json(), { error: "internal_error" });
});
Deno.test("webhook authenticates raw bytes, timestamp, and rejects tampering/replay", async () => {
  const secret = "x".repeat(32); const raw = '{"text":"private"}'; const timestamp = "1791158400";
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const hash = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${raw}`));
  const signature = [...new Uint8Array(hash)].map((n) => n.toString(16).padStart(2, "0")).join("");
  await verifyWebhook(raw, timestamp, signature, secret, Number(timestamp));
  await rejects(() => verifyWebhook(raw + " ", timestamp, signature, secret, Number(timestamp)));
  await rejects(() => verifyWebhook(raw, timestamp, signature, secret, Number(timestamp) + 301));
  await rejects(() => verifyWebhook(raw, timestamp, signature, "", Number(timestamp)));
});
Deno.test("expected validation errors keep stable public codes", async () => {
  const fn = endpoint(() => Promise.reject(new HttpError(400, "confirmation_required")), false);
  const result = await fn(new Request("https://test", { method: "POST" }));
  equal(result.status, 400); equal(await result.json(), { error: "confirmation_required" });
});
