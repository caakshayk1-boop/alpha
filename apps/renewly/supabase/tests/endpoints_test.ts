import { handler as deletion } from "../functions/account-delete/index.ts";
import { handler as sweep } from "../functions/reminder-sweep/index.ts";
import { handler as inbound } from "../functions/inbound-webhook/index.ts";
import { handler as documentIngest } from "../functions/document-ingest/index.ts";

function assert(value: unknown): asserts value { if (!value) throw new Error("assertion failed"); }
const userId = "11111111-1111-4111-8111-111111111111";
const req = (body: unknown) => new Request("https://test", { method: "POST", headers: { Authorization: "Bearer synthetic.jwt", "Content-Type": "application/json" }, body: JSON.stringify(body) });
function setup() {
  Deno.env.set("SUPABASE_URL", "https://supabase.example.invalid");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "synthetic-service-key");
  Deno.env.set("ALLOWED_ORIGINS", "https://renewly.example.invalid");
}
function clean() { for (const key of ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "ALLOWED_ORIGINS", "REMINDER_SWEEP_SECRET"]) Deno.env.delete(key); }

Deno.test("account deletion purges and verifies storage before deleting Auth", async () => {
  setup(); const originalFetch = globalThis.fetch; const operations: string[] = []; let purged = false;
  globalThis.fetch = (input, init) => {
    const url = String(input); operations.push(`${init?.method ?? "GET"} ${url}`);
    if (url.endsWith("/auth/v1/user")) return Promise.resolve(Response.json({ id: userId }));
    if (url.includes("/rest/v1/profiles")) return Promise.resolve(new Response(null, { status: 204 }));
    if (url.endsWith("/storage/v1/object/list/documents")) {
      const body = JSON.parse(String(init?.body));
      assert(body.prefix === userId);
      return Promise.resolve(Response.json(purged ? [] : [{ id: "object-id", name: "private.txt" }]));
    }
    if (url.endsWith("/storage/v1/object/documents")) {
      assert(JSON.parse(String(init?.body)).prefixes[0] === `${userId}/private.txt`);
      purged = true; return Promise.resolve(Response.json([]));
    }
    if (url.endsWith(`/auth/v1/admin/users/${userId}`)) { assert(purged); return Promise.resolve(Response.json({})); }
    throw new Error("unexpected mocked call");
  };
  try {
    const response = await deletion(req({ confirm: "DELETE_MY_ACCOUNT" }));
    assert(response.status === 200);
    assert(operations.at(-1)?.includes("/auth/v1/admin/users/"));
    assert(operations.filter((op) => op.includes("/object/list/")).length === 2);
  } finally { globalThis.fetch = originalFetch; clean(); }
});
Deno.test("failed storage purge preserves Auth user and reports retryable backend failure", async () => {
  setup(); const originalFetch = globalThis.fetch; let authDelete = false;
  globalThis.fetch = (input) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return Promise.resolve(Response.json({ id: userId }));
    if (url.includes("/rest/v1/profiles")) return Promise.resolve(new Response(null, { status: 204 }));
    if (url.includes("/auth/v1/admin/users/")) authDelete = true;
    return Promise.resolve(new Response(null, { status: 503 }));
  };
  try {
    const response = await deletion(req({ confirm: "DELETE_MY_ACCOUNT" }));
    assert(response.status === 502); assert(!authDelete);
  } finally { globalThis.fetch = originalFetch; clean(); }
});
Deno.test("unconfigured notifier fails closed before digest/backend access", async () => {
  Deno.env.set("REMINDER_SWEEP_SECRET", "x".repeat(32));
  const request = new Request("https://test", { method: "POST", headers: { Authorization: `Bearer ${"x".repeat(32)}`, "Content-Type": "application/json" }, body: "{}" });
  try { assert((await sweep(request)).status === 503); } finally { clean(); }
});
Deno.test("unauthenticated sweeps and unconfigured inbound adapters reject", async () => {
  Deno.env.set("REMINDER_SWEEP_SECRET", "x".repeat(32));
  try {
    assert((await sweep(req({}))).status === 401);
    assert((await inbound(req({}))).status === 503);
  } finally { clean(); }
});

Deno.test("document ingestion hashes, stores under the user, extracts text, and always requires review", async () => {
  setup(); const originalFetch = globalThis.fetch; const calls: string[] = [];
  let candidate: unknown; let adapter: unknown;
  globalThis.fetch = (input, init) => {
    const url = String(input); calls.push(`${init?.method ?? "GET"} ${url}`);
    if (url.endsWith("/auth/v1/user")) return Promise.resolve(Response.json({ id: userId }));
    if (url.includes("/rest/v1/profiles")) return Promise.resolve(Response.json([{ deleting: false }]));
    if (url.includes("/rest/v1/documents?") && init?.method !== "PATCH") return Promise.resolve(Response.json([]));
    if (url.includes("/storage/v1/object/documents/") && init?.method === "POST") return Promise.resolve(Response.json({}));
    if (url.includes("/rest/v1/rpc/reserve_document_ingest")) {
      const body = JSON.parse(String(init?.body));
      return Promise.resolve(Response.json({ document: { id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", mime_type: body.p_mime_type, size_bytes: body.p_size, content_hash: body.p_content_hash, retention_mode: "ephemeral", storage_deleted_at: null }, claimed: true, state: "reserved", lease_token: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", extraction_id: null }));
    }
    if (url.includes("/rest/v1/rpc/document_ingest_step")) return Promise.resolve(Response.json({ object_path: `${userId}/hash/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.txt` }));
    if (url.includes("/rest/v1/rpc/complete_document_ingest")) {
      const body = JSON.parse(String(init?.body)); candidate = body.p_candidate; adapter = body.p_adapter;
      return Promise.resolve(Response.json({ extraction_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd" }));
    }
    if (url.includes("/rest/v1/extractions")) return Promise.resolve(Response.json([{ id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", candidate, adapter, requires_confirmation: true }]));
    if (url.includes("/storage/v1/object/documents/") && init?.method === "DELETE") return Promise.resolve(Response.json({}));
    if (url.includes("/rest/v1/documents?") && init?.method === "PATCH") return Promise.resolve(new Response(null, { status: 204 }));
    throw new Error(`unexpected mocked call ${url}`);
  };
  try {
    const response = await documentIngest(new Request("https://test", { method: "POST", headers: { Authorization: "Bearer synthetic.jwt", "Content-Type": "text/plain", "x-file-name": "insurance.txt" }, body: "Expires 2027-01-01" }));
    const body = await response.json();
    assert(response.status === 200); assert(body.extraction.requiresConfirmation === true); assert(body.extraction.candidate.expiresAt === "2027-01-01"); assert(body.document.retention === "ephemeral");
    assert(calls.some((call) => call.includes("/storage/v1/object/documents/") && call.startsWith("DELETE")));
    const image = await documentIngest(new Request("https://test", { method: "POST", headers: { Authorization: "Bearer synthetic.jwt", "Content-Type": "image/png", "x-file-name": "receipt.png" }, body: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]) }));
    const imageBody = await image.json();
    assert(image.status === 200); assert(imageBody.extraction.status === "unavailable"); assert(imageBody.extraction.adapter === "unavailable"); assert(imageBody.extraction.requiresConfirmation === true);
  } finally { globalThis.fetch = originalFetch; clean(); }
});
