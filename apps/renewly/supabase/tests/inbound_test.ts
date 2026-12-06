import { handler as inbound } from "../functions/inbound-webhook/index.ts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const secret = "s".repeat(32);
const event = "provider-event-1";

async function request(body: string): Promise<Request> {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signatureBytes = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${timestamp}.${body}`),
  );
  const signature = [...new Uint8Array(signatureBytes)].map((value) =>
    value.toString(16).padStart(2, "0")
  ).join("");
  return new Request("https://inbound.test", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-renewly-timestamp": timestamp,
      "x-renewly-signature": signature,
    },
    body,
  });
}

function setup() {
  Deno.env.set("INBOUND_ADAPTER", "signed-json-v1");
  Deno.env.set("INBOUND_WEBHOOK_SECRET", secret);
  Deno.env.set("SUPABASE_URL", "https://supabase.example.invalid");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-test-key");
}

function cleanup() {
  for (
    const name of [
      "INBOUND_ADAPTER",
      "INBOUND_WEBHOOK_SECRET",
      "SUPABASE_URL",
      "SUPABASE_SERVICE_ROLE_KEY",
    ]
  ) Deno.env.delete(name);
}

function payload() {
  return JSON.stringify({
    eventId: event,
    routeToken: "r".repeat(43),
    mimeType: "text/plain",
    text: "Insurance\nExpires 2027-01-01",
  });
}

Deno.test("inbound insertion is provider-event idempotent and candidate remains confirmation-gated", async () => {
  setup();
  const originalFetch = globalThis.fetch;
  let extractionBody: Record<string, unknown> | undefined;
  const calls: string[] = [];
  globalThis.fetch = (input, init) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("/rpc/reserve_inbound")) {
      return Promise.resolve(
        Response.json({
          userId: "11111111-1111-4111-8111-111111111111",
          status: "processing",
          shouldProcess: true,
          recovered: false,
          attempts: 1,
        }),
      );
    }
    if (url.includes("/rest/v1/extractions?on_conflict=provider_event_id")) {
      extractionBody = JSON.parse(String(init?.body));
      return Promise.resolve(
        Response.json([{ id: "22222222-2222-4222-8222-222222222222" }]),
      );
    }
    if (url.includes("/rpc/complete_inbound")) {
      return Promise.resolve(
        Response.json({
          status: "candidate_created",
          requiresConfirmation: true,
        }),
      );
    }
    throw new Error(`unexpected mocked call: ${url}`);
  };
  try {
    const response = await inbound(await request(payload()));
    assert(response.status === 200, "successful inbound event returns 200");
    assert(
      JSON.stringify(await response.json()) ===
        JSON.stringify({
          received: true,
          status: "candidate_created",
          recovered: false,
          requiresConfirmation: true,
        }),
      "candidate status is explicit",
    );
    assert(
      extractionBody?.provider_event_id === event,
      "provider event identity is persisted for idempotency",
    );
    assert(
      extractionBody?.candidate_status === "needs_review",
      "candidate starts in needs-review state",
    );
    assert(
      extractionBody?.requires_confirmation === true,
      "candidate cannot bypass confirmation",
    );
    assert(
      calls.filter((url) => url.includes("/rest/v1/extractions")).length === 1,
      "one extraction insertion is attempted",
    );
  } finally {
    globalThis.fetch = originalFetch;
    cleanup();
  }
});

Deno.test("inbound duplicate reports candidate-created instead of silently reprocessing", async () => {
  setup();
  const originalFetch = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = (input) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("/rpc/reserve_inbound")) {
      return Promise.resolve(
        Response.json({
          status: "candidate_created",
          duplicate: true,
          shouldProcess: false,
        }),
      );
    }
    throw new Error(`duplicate tried an unexpected call: ${url}`);
  };
  try {
    const response = await inbound(await request(payload()));
    assert(response.status === 200, "duplicate is acknowledged");
    assert(
      JSON.stringify(await response.json()) ===
        JSON.stringify({
          received: true,
          duplicate: true,
          status: "candidate_created",
          requiresConfirmation: true,
        }),
      "duplicate status is explicit",
    );
    assert(calls.length === 1, "duplicate does not invoke extraction again");
  } finally {
    globalThis.fetch = originalFetch;
    cleanup();
  }
});

Deno.test("known processing failure returns bounded recovery status", async () => {
  setup();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (input) => {
    const url = String(input);
    if (url.includes("/rpc/reserve_inbound")) {
      return Promise.resolve(
        Response.json({
          status: "processing",
          shouldProcess: true,
          recovered: true,
          attempts: 2,
        }),
      );
    }
    if (url.includes("/rest/v1/extractions?on_conflict=provider_event_id")) {
      return Promise.resolve(new Response(null, { status: 503 }));
    }
    if (url.includes("/rpc/fail_inbound")) {
      return Promise.resolve(
        Response.json({ status: "recovery_required", attempts: 2 }),
      );
    }
    throw new Error(`failure tried an unexpected call: ${url}`);
  };
  try {
    const response = await inbound(await request(payload()));
    assert(
      response.status === 200,
      "known failure is represented as recoverable state",
    );
    assert(
      JSON.stringify(await response.json()) ===
        JSON.stringify({
          received: false,
          status: "recovery_required",
          requiresConfirmation: true,
        }),
      "recovery state is explicit",
    );
  } finally {
    globalThis.fetch = originalFetch;
    cleanup();
  }
});
