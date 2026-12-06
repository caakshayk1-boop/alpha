export class HttpError extends Error {
  constructor(public status: number, public code: string) { super(code); }
}
export function env(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new HttpError(503, "service_unconfigured");
  return value;
}
export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new HttpError(400, "invalid_object");
  return value as Record<string, unknown>;
}
export function exact(value: Record<string, unknown>, keys: string[]) {
  if (Object.keys(value).some((key) => !keys.includes(key))) throw new HttpError(400, "unknown_field");
}
export function text(value: unknown, max: number, min = 1): string {
  if (typeof value !== "string" || value.length < min || value.length > max) throw new HttpError(400, "invalid_string");
  return value;
}
export function uuid(value: unknown): string {
  const result = text(value, 36);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(result)) throw new HttpError(400, "invalid_id");
  return result;
}
export async function rawBody(req: Request | Response, limit = 65536): Promise<string> {
  if (!req.body) throw new HttpError(400, "body_required");
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = []; let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) { await reader.cancel(); throw new HttpError(413, "body_too_large"); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}
export async function rawBytes(req: Request | Response, limit = 10485760): Promise<Uint8Array> {
  if (!req.body) throw new HttpError(400, "body_required");
  const declared = req.headers.get("content-length");
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > limit)) throw new HttpError(413, "body_too_large");
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = []; let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) { await reader.cancel(); throw new HttpError(413, "body_too_large"); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  if (!bytes.length) throw new HttpError(400, "body_required");
  return bytes;
}
export async function jsonBody(req: Request): Promise<Record<string, unknown>> {
  if (!req.headers.get("content-type")?.startsWith("application/json")) throw new HttpError(415, "json_required");
  try { return object(JSON.parse(await rawBody(req))); }
  catch (error) { if (error instanceof HttpError) throw error; throw new HttpError(400, "invalid_json"); }
}
export function secureEndpoint(name: string): string {
  const url = new URL(env(name));
  if (url.protocol !== "https:" || url.username || url.password || url.hash) throw new HttpError(503, "adapter_unconfigured");
  return url.href;
}
export function equalSecret(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a); const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}
export function systemAuth(req: Request) {
  const secret = env("REMINDER_SWEEP_SECRET");
  if (secret.length < 32) throw new HttpError(503, "service_unconfigured");
  if (!equalSecret(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) throw new HttpError(401, "unauthorized");
}
type Handler = (req: Request) => Promise<unknown>;
export function endpoint(handler: Handler, browser = true): (req: Request) => Promise<Response> {
  return async (req) => {
    const headers = new Headers({ "Content-Type": "application/json", "Cache-Control": "no-store", "Vary": "Origin" });
    try {
      const origin = req.headers.get("origin");
      if (browser) {
        const allowed = env("ALLOWED_ORIGINS").split(",").map((s) => s.trim()).filter(Boolean);
        if (allowed.includes("*") || !allowed.length) throw new HttpError(503, "cors_unconfigured");
        if (origin && !allowed.includes(origin)) throw new HttpError(403, "origin_forbidden");
        if (origin) {
          headers.set("Access-Control-Allow-Origin", origin);
          headers.set("Access-Control-Allow-Headers", "authorization, apikey, content-type");
          headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
        }
      } else if (origin) throw new HttpError(403, "origin_forbidden");
      if (req.method === "OPTIONS" && browser) return new Response(null, { status: 204, headers });
      if (req.method !== "POST") throw new HttpError(405, "method_not_allowed");
      return new Response(JSON.stringify(await handler(req)), { status: 200, headers });
    } catch (error) {
      // Never log bodies, provider messages, JWTs, URLs or private content.
      const status = error instanceof HttpError ? error.status : 500;
      const code = error instanceof HttpError ? error.code : "internal_error";
      return new Response(JSON.stringify({ error: code }), { status, headers });
    }
  };
}
