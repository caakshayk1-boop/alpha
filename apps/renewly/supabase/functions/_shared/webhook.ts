import { equalSecret, HttpError } from "./http.ts";

export async function sha256(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((n) => n.toString(16).padStart(2, "0")).join("");
}
export async function verifyWebhook(raw: string, timestamp: string | null, signature: string | null, secret: string, nowSeconds: number) {
  if (secret.length < 32) throw new HttpError(503, "webhook_unconfigured");
  if (!timestamp || !/^\d{10}$/.test(timestamp) || Math.abs(nowSeconds - Number(timestamp)) > 300 || !signature || !/^[0-9a-f]{64}$/.test(signature)) throw new HttpError(401, "invalid_signature");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const hash = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${raw}`));
  const expected = [...new Uint8Array(hash)].map((n) => n.toString(16).padStart(2, "0")).join("");
  if (!equalSecret(signature, expected)) throw new HttpError(401, "invalid_signature");
}
