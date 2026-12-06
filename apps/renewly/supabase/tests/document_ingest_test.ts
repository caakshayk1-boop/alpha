import { handler } from "../functions/document-ingest/index.ts";
import { fallbackCandidate } from "../functions/_shared/vault.ts";

function assert(value: unknown, message = "assertion failed"): asserts value { if (!value) throw new Error(message); }
const user = "11111111-1111-4111-8111-111111111111";
const id = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const token = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const marker = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const path = `${user}/hash/${token}.txt`;

function request(retain = false, recover = false, mime = "text/plain", body: BodyInit = "Expires 2027-01-01") {
  return new Request("https://test", { method: "POST", headers: {
    Authorization: "Bearer synthetic.jwt", "Content-Type": mime,
    "x-retain-document": String(retain), "x-document-recover": String(recover),
  }, body });
}

type Fixture = {
  claimed: boolean; state: string; retention: string; hasMarker: boolean; adapter: string;
  upload?: () => Promise<Response>; cleanup?: () => Promise<Response>;
};
async function withFixture(run: (fixture: Fixture, calls: string[]) => Promise<void>) {
  const original = globalThis.fetch;
  const env = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "ALLOWED_ORIGINS", "EXTRACTION_ADAPTER_URL", "EXTRACTION_ADAPTER_KEY"];
  const previous = env.map((key) => Deno.env.get(key));
  Deno.env.set("SUPABASE_URL", "https://supabase.example.invalid");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "synthetic-service-key");
  Deno.env.set("ALLOWED_ORIGINS", "https://renewly.example.invalid");
  Deno.env.delete("EXTRACTION_ADAPTER_URL"); Deno.env.delete("EXTRACTION_ADAPTER_KEY");
  const fixture: Fixture = { claimed: true, state: "reserved", retention: "ephemeral", hasMarker: false, adapter: "regex" };
  const calls: string[] = [];
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
    const rpc = url.split("/rpc/")[1];
    calls.push(rpc === "document_ingest_step" ? `step:${body.p_step}` : `${init?.method ?? "GET"}:${rpc ?? url}`);
    if (url.endsWith("/auth/v1/user")) return Response.json({ id: user });
    if (url.includes("/rest/v1/profiles")) return Response.json([{ deleting: false }]);
    if (rpc === "reserve_document_ingest") {
      const claimed = fixture.claimed && (fixture.state === "reserved" || body.p_recover);
      if (claimed) fixture.claimed = false;
      return Response.json({ document: { id, object_path: path, mime_type: "text/plain", size_bytes: 18, content_hash: "hash", retention_mode: fixture.retention, storage_deleted_at: fixture.state === "complete" && fixture.retention === "ephemeral" ? "deleted" : null },
        claimed, lease_token: claimed ? token : null, state: claimed ? fixture.state : fixture.state === "reserved" || ["uploading", "uploaded", "extracting", "candidate_ready", "cleaning"].includes(fixture.state) ? "in_progress" : fixture.state,
        extraction_id: fixture.hasMarker ? marker : null, deduplicated: fixture.hasMarker });
    }
    if (rpc === "document_ingest_step") {
      assert(body.p_token === token);
      fixture.state = ({ upload: "uploading", uploaded: "uploaded", extract: "extracting", cleanup: "cleaning", deleted: "complete" } as Record<string, string>)[body.p_step];
      return Response.json({ object_path: path, state: fixture.state });
    }
    if (url.includes("/storage/v1/object/documents/")) {
      if (init?.method === "POST") return fixture.upload ? await fixture.upload() : Response.json({});
      if (init?.method === "DELETE") return fixture.cleanup ? await fixture.cleanup() : Response.json({});
    }
    if (rpc === "complete_document_ingest") {
      fixture.hasMarker = true; fixture.adapter = body.p_adapter;
      fixture.state = fixture.retention === "retained" ? "complete" : "candidate_ready";
      return Response.json({ extraction_id: marker });
    }
    if (url.includes("/rest/v1/extractions?")) {
      assert(url.includes(`&id=eq.${marker}`), "response must use durable final candidate marker");
      return Response.json([{ id: marker, candidate: fallbackCandidate("Review"), adapter: fixture.adapter }]);
    }
    throw new Error("unexpected mocked backend call");
  };
  try { await run(fixture, calls); }
  finally {
    globalThis.fetch = original;
    env.forEach((key, index) => previous[index] === undefined ? Deno.env.delete(key) : Deno.env.set(key, previous[index]!));
  }
}

Deno.test("document lease reserves before upload; default cleanup follows the final marker", async () => {
  await withFixture(async (_fixture, calls) => {
    const response = await handler(request()); const body = await response.json();
    assert(response.status === 200); assert(body.document.storageAvailable === false);
    assert(body.extraction.requiresConfirmation && body.deduplicated === false);
    const reserve = calls.indexOf("POST:reserve_document_ingest");
    const upload = calls.findIndex((call) => call.startsWith("POST:https://supabase.example.invalid/storage/"));
    const complete = calls.indexOf("POST:complete_document_ingest");
    const cleanup = calls.indexOf("step:cleanup");
    assert(reserve < upload && complete < cleanup);
    assert(calls.filter((call) => call === "step:extract").length === 1);
  });
});

Deno.test("concurrent document loser never uploads, deletes or starts extraction", async () => {
  await withFixture(async (fixture, calls) => {
    let started!: () => void; let release!: () => void;
    const startedPromise = new Promise<void>((resolve) => started = resolve);
    const releasePromise = new Promise<void>((resolve) => release = resolve);
    fixture.retention = "retained";
    fixture.upload = async () => { started(); await releasePromise; return Response.json({}); };
    const winner = handler(request(true));
    await startedPromise;
    const before = calls.length;
    try {
      const loser = await handler(request(false)); const body = await loser.json();
      assert(loser.status === 409 && body.error === "document_in_progress");
      assert(!calls.slice(before).some((call) => call.includes("storage/") || call.startsWith("step:")));
    } finally { release(); }
    assert((await winner).status === 200);
    assert(calls.filter((call) => call === "step:extract").length === 1);
    assert(!calls.some((call) => call.startsWith("DELETE:")));
  });
});

Deno.test("uncertain upload preserves durable attempt and never deletes or charges quota", async () => {
  await withFixture(async (fixture, calls) => {
    fixture.upload = () => Promise.reject(new TypeError("uncertain network outcome"));
    const response = await handler(request());
    assert(response.status === 409 && (await response.json()).error === "document_recovery_required");
    assert(fixture.state === "uploading");
    assert(!calls.some((call) => call.startsWith("DELETE:") || call === "step:extract" || call === "POST:complete_document_ingest"));
    const retry = await handler(request());
    assert(retry.status === 409 && (await retry.json()).error === "document_in_progress");
  });
});

Deno.test("retained complete dedupe ignores conflicting retention and reports unavailable adapter", async () => {
  await withFixture(async (fixture, calls) => {
    fixture.claimed = false; fixture.state = "complete"; fixture.retention = "retained"; fixture.hasMarker = true; fixture.adapter = "unavailable";
    const response = await handler(request(false)); const body = await response.json();
    assert(response.status === 200 && body.deduplicated);
    assert(body.document.retention === "retained" && body.document.storageAvailable);
    assert(body.extraction.adapter === "unavailable" && body.extraction.status === "unavailable");
    assert(!calls.some((call) => call.includes("storage/") || call.startsWith("step:")));
  });
});

Deno.test("cleanup uncertainty preserves candidate; explicit recovery performs cleanup only", async () => {
  await withFixture(async (fixture, calls) => {
    fixture.cleanup = () => Promise.reject(new TypeError("cleanup timeout"));
    const response = await handler(request());
    assert(response.status === 409 && fixture.hasMarker);
    fixture.state = "candidate_ready"; fixture.claimed = true; fixture.cleanup = undefined;
    const before = calls.length;
    const recovery = await handler(request(false, true));
    assert(recovery.status === 200);
    assert(!calls.slice(before).some((call) => call === "step:extract" || call === "step:upload" || call === "POST:complete_document_ingest"));
  });
});

Deno.test("expired attempts require explicit recovery and exhausted attempts remain fenced", async () => {
  await withFixture(async (fixture, calls) => {
    fixture.claimed = false; fixture.state = "recovery_required";
    let response = await handler(request());
    assert(response.status === 409 && (await response.json()).error === "document_recovery_required");
    fixture.state = "recovery_exhausted";
    response = await handler(request(false, true));
    assert(response.status === 409 && (await response.json()).error === "document_recovery_exhausted");
    assert(!calls.some((call) => call.includes("storage/") || call.startsWith("step:")));
  });
});

Deno.test("MIME mismatch is rejected before reservation, storage or quota", async () => {
  await withFixture(async (_fixture, calls) => {
    const response = await handler(request(false, false, "application/pdf", "not a PDF"));
    assert(response.status === 415 && (await response.json()).error === "document_content_mismatch");
    assert(!calls.some((call) => call.includes("reserve_document") || call.includes("storage/") || call.startsWith("step:")));
  });
});
