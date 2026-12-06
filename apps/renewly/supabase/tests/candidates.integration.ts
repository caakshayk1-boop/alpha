/**
 * Real Auth/PostgREST candidate-inbox contract on a disposable loopback stack.
 * Requires TEST_SUPABASE_URL, TEST_SUPABASE_ANON_KEY and
 * TEST_SUPABASE_SERVICE_ROLE_KEY. No CLI fallback, migrations or resets.
 *
 * deno test --allow-env=TEST_SUPABASE_URL,TEST_SUPABASE_ANON_KEY,TEST_SUPABASE_SERVICE_ROLE_KEY --allow-net supabase/tests/candidates.integration.ts
 */

type Config = { url: string; anonKey: string; serviceRoleKey: string };
type JsonRecord = Record<string, unknown>;
type Result = { status: number; body: unknown };
type Account = { id: string; token: string };

function assert(value: unknown, label: string): asserts value {
  // Labels are authored here, never derived from response bodies or credentials.
  if (!value) throw new Error(label);
}

function record(value: unknown): JsonRecord {
  assert(value !== null && typeof value === "object" && !Array.isArray(value), "Expected JSON object (body withheld)");
  return value as JsonRecord;
}

function rows(value: unknown): JsonRecord[] {
  assert(Array.isArray(value), "Expected row array (body withheld)");
  return value.map(record);
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, entry]) => [key, canonical(entry)]));
  }
  return value;
}

function equal(actual: unknown, expected: unknown, label: string): void {
  assert(JSON.stringify(canonical(actual)) === JSON.stringify(canonical(expected)), label);
}

function config(): Config {
  const url = Deno.env.get("TEST_SUPABASE_URL");
  const anonKey = Deno.env.get("TEST_SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("TEST_SUPABASE_SERVICE_ROLE_KEY");
  assert(url && anonKey && serviceRoleKey, "Integration config missing: supply all three TEST_SUPABASE_* variables for a disposable stack");
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Invalid TEST_SUPABASE_URL (value withheld)");
  }
  assert(
    ["127.0.0.1", "localhost", "[::1]"].includes(parsed.hostname) &&
      ["http:", "https:"].includes(parsed.protocol) &&
      !parsed.username && !parsed.password && !parsed.search && !parsed.hash && parsed.pathname === "/",
    "Refusing TEST_SUPABASE_URL: a loopback HTTP(S) origin without credentials, path or query is required",
  );
  return { url: parsed.origin, anonKey, serviceRoleKey };
}

async function request(
  c: Config,
  method: string,
  path: string,
  token?: string,
  body?: unknown,
): Promise<Result> {
  const service = token === c.serviceRoleKey;
  try {
    const response = await fetch(`${c.url}${path}`, {
      method,
      // Anonymous calls deliberately omit Authorization entirely.
      headers: {
        apikey: service ? c.serviceRoleKey : c.anonKey,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        Prefer: "return=representation",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: "error", // Do not forward credentials outside the checked origin.
      signal: AbortSignal.timeout(15_000),
    });
    const text = await response.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error("Response was not JSON");
      }
    }
    return { status: response.status, body: parsed };
  } catch {
    // fetch/JSON errors may contain a URL, body or token. Never expose causes.
    throw new Error("Local integration HTTP request failed (transport/body details withheld)");
  }
}

function ok(result: Result, label: string): unknown {
  assert(result.status >= 200 && result.status < 300, `${label}: HTTP ${result.status} (body withheld)`);
  return result.body;
}

function denied(result: Result, statuses: number[], code: string, label: string, message?: string): void {
  assert(statuses.includes(result.status), `${label}: expected denial, received HTTP ${result.status} (body withheld)`);
  const error = record(result.body);
  assert(error.code === code, `${label}: unexpected error code (body withheld)`);
  if (message) assert(error.message === message, `${label}: unexpected rejection reason (body withheld)`);
}

async function rest(c: Config, method: string, path: string, token?: string, body?: unknown): Promise<Result> {
  return await request(c, method, `/rest/v1/${path}`, token, body);
}

async function readRows(c: Config, path: string, token: string): Promise<JsonRecord[]> {
  return rows(ok(await rest(c, "GET", path, token), "Readback"));
}

async function rpc(c: Config, name: string, token: string | undefined, body: JsonRecord): Promise<Result> {
  return await rest(c, "POST", `rpc/${name}`, token, body);
}

async function createAccount(c: Config, cleanup: Set<string>): Promise<Account> {
  const requestedId = crypto.randomUUID();
  const email = `candidate-http-${requestedId}@example.invalid`;
  const password = `Local-${crypto.randomUUID()}-9a!`;
  // Register BEFORE HTTP: even a response/transport failure can leave a user.
  cleanup.add(requestedId);
  const created = record(ok(await request(c, "POST", "/auth/v1/admin/users", c.serviceRoleKey, {
    id: requestedId,
    email,
    password,
    email_confirm: true,
  }), "Create disposable account"));
  assert(typeof created.id === "string" && /^[0-9a-f-]{36}$/i.test(created.id), "Auth returned no valid account id (body withheld)");
  cleanup.add(created.id);
  const session = record(ok(await request(c, "POST", "/auth/v1/token?grant_type=password", undefined, {
    email,
    password,
  }), "Sign in disposable account"));
  assert(typeof session.access_token === "string" && session.access_token.length > 0, "Auth returned no access token (body withheld)");
  assert(record(session.user).id === created.id, "Auth session must belong to the disposable account");
  return { id: created.id, token: session.access_token };
}

function itemPayload(id = crypto.randomUUID()): JsonRecord {
  return {
    id,
    title: "Synthetic reviewed policy",
    expires_at: "2099-01-31",
    timezone: "UTC",
    amount_minor: 12345,
    currency: "MYR",
    category: "insurance",
    provider: "Synthetic provider",
    reference_number: "SYNTHETIC-REF",
    renewal_cycle: "annual",
    cycle_months: null,
    anchor_day: 31,
    reminder_offsets: [7, 0],
    status: "active",
    source: "email",
    notes: "Synthetic confirmation fixture",
  };
}

const projection = "id,candidate,adapter,created_at,candidate_status,document_id";

async function artifacts(c: Config, account: Account): Promise<unknown> {
  return {
    items: await readRows(c, "items?select=*&order=id.asc", account.token),
    events: await readRows(c, "item_events?select=*&order=id.asc", account.token),
    reminders: await readRows(c, "reminders?select=*&order=id.asc", account.token),
    usage: await readRows(c, "usage?select=*&order=period.asc,kind.asc", account.token),
  };
}

async function candidateState(c: Config, id: string): Promise<JsonRecord> {
  const found = await readRows(c, `extractions?select=id,candidate_status,confirmed_item_id&id=eq.${id}`, c.serviceRoleKey);
  assert(found.length === 1, "Candidate state readback must contain one row");
  return found[0];
}

Deno.test("Authenticated candidate inbox HTTP contract on disposable local Supabase", async (t) => {
  const c = config(); // Missing config FAILS; it never becomes a passing skip.
  const cleanup = new Set<string>();
  const cleanupFailures: number[] = [];
  try {
    // Every account creation, login and fixture write is inside this finally.
    const owner = await createAccount(c, cleanup);
    const other = await createAccount(c, cleanup);
    const quota = await createAccount(c, cleanup);
    const documentId = crypto.randomUUID();
    const confirmId = crypto.randomUUID();
    const discardId = crypto.randomUUID();
    const invalidId = crypto.randomUUID();
    const failedId = crypto.randomUUID();
    const fencedId = crypto.randomUUID();
    const otherId = crypto.randomUUID();
    const quotaId = crypto.randomUUID();
    const candidate = { title: "Synthetic review only", expiresAt: null };
    ok(await rest(c, "POST", "documents", c.serviceRoleKey, {
      id: documentId,
      user_id: owner.id,
      object_path: `${owner.id}/synthetic-candidate.txt`,
      mime_type: "text/plain",
      size_bytes: 12,
    }), "Seed synthetic document metadata");
    ok(await rest(c, "POST", "extractions", c.serviceRoleKey, [
      { id: confirmId, user_id: owner.id, candidate, adapter: "regex", candidate_status: "needs_review", document_id: documentId },
      ...[discardId, invalidId, fencedId].map((id) => ({ id, user_id: owner.id, candidate: {}, adapter: "model", candidate_status: "needs_review", document_id: null })),
      { id: failedId, user_id: owner.id, candidate: {}, adapter: "unavailable", candidate_status: "failed", document_id: null },
      { id: otherId, user_id: other.id, candidate: { title: "Synthetic other inbox" }, adapter: "regex", candidate_status: "needs_review", document_id: null },
      { id: quotaId, user_id: quota.id, candidate: {}, adapter: "regex", candidate_status: "needs_review", document_id: null },
    ]), "Seed synthetic candidates");

    // Stop on the first failed step, but always finish account cleanup.
    const step = async (name: string, fn: () => Promise<void>) => {
      assert(await t.step(name, fn), "Candidate integration step failed (see named step)");
    };

    await step("owner reads exact inbox projection; ingestion does not auto-save", async () => {
      const inbox = await readRows(c, `extractions?select=${projection}&order=created_at.desc,id.asc&limit=50`, owner.token);
      assert(inbox.length === 5, "Owner must read exactly its five seeded candidates");
      const ownerIds = new Set<string>([confirmId, discardId, invalidId, failedId, fencedId]);
      assert(inbox.every((row) => ownerIds.has(String(row.id))), "Inbox leaked another account's candidate");
      const first = inbox.find((row) => row.id === confirmId);
      assert(first, "Document candidate missing from owner inbox");
      equal(Object.keys(first).sort(), projection.split(",").sort(), "Inbox projection keys differ");
      equal(first.candidate, candidate, "Inbox changed original candidate JSON");
      assert(first.adapter === "regex" && first.candidate_status === "needs_review" && first.document_id === documentId, "Inbox metadata differs");
      assert(typeof first.created_at === "string" && Number.isFinite(Date.parse(first.created_at)), "Inbox creation timestamp missing");
      for (const field of ["user_id", "provider_event_id", "confirmed_item_id"]) {
        denied(await rest(c, "GET", `extractions?select=${field}`, owner.token), [403], "42501", "Server-only inbox column");
      }
      equal(await artifacts(c, owner), { items: [], events: [], reminders: [], usage: [] }, "Candidate ingestion must not create items, events, reminders or usage");
    });

    await step("cross-account and anonymous access denied; direct writes denied", async () => {
      assert((await readRows(c, `extractions?select=${projection}&id=eq.${confirmId}`, other.token)).length === 0, "Cross-account SELECT leaked candidate");
      const ownOther = await readRows(c, `extractions?select=${projection}`, other.token);
      assert(ownOther.length === 1 && ownOther[0].id === otherId, "Other account must retain its own inbox");
      const before = await candidateState(c, confirmId);
      for (const [actor, id] of [[other, confirmId], [owner, otherId]] as const) {
        denied(await rpc(c, "confirm_extraction", actor.token, { p_extraction_id: id, p_item: itemPayload() }), [400], "P0001", "Cross-account confirm", "candidate not found");
        denied(await rpc(c, "discard_extraction", actor.token, { p_extraction_id: id }), [400], "P0001", "Cross-account discard", "candidate not found");
      }
      denied(await rest(c, "GET", `extractions?select=${projection}`), [401], "42501", "Anonymous inbox read");
      denied(await rpc(c, "confirm_extraction", undefined, { p_extraction_id: confirmId, p_item: itemPayload() }), [401], "42501", "Anonymous confirm");
      denied(await rpc(c, "discard_extraction", undefined, { p_extraction_id: discardId }), [401], "42501", "Anonymous discard");
      const insertedId = crypto.randomUUID();
      denied(await rest(c, "POST", "extractions", owner.token, { id: insertedId, candidate: {}, adapter: "regex" }), [403], "42501", "Direct candidate insert");
      denied(await rest(c, "PATCH", `extractions?id=eq.${confirmId}`, owner.token, { candidate_status: "discarded" }), [403], "42501", "Direct candidate update");
      denied(await rest(c, "DELETE", `extractions?id=eq.${confirmId}`, owner.token), [403], "42501", "Direct candidate delete");
      assert((await readRows(c, `extractions?select=id&id=eq.${insertedId}`, c.serviceRoleKey)).length === 0, "Denied insert persisted a candidate");
      equal(await candidateState(c, confirmId), before, "Denied requests changed owner candidate");
      assert((await candidateState(c, otherId)).candidate_status === "needs_review", "Cross-account request changed other candidate");
      equal(await artifacts(c, owner), { items: [], events: [], reminders: [], usage: [] }, "Denied requests wrote owner artifacts");
      equal(await artifacts(c, other), { items: [], events: [], reminders: [], usage: [] }, "Denied requests wrote other artifacts");
    });

    const payload = itemPayload();
    const itemId = String(payload.id);
    const receipt = { itemId, status: "confirmed" };
    await step("explicit confirmation atomically saves reviewed fields, event and reminders", async () => {
      const result = record(ok(await rpc(c, "confirm_extraction", owner.token, { p_extraction_id: confirmId, p_item: payload }), "Explicit confirm"));
      assert(result.itemId === receipt.itemId && result.status === receipt.status && Object.keys(result).length === 2, "Confirmation receipt differs");
      const saved = await readRows(c, `items?select=${Object.keys(payload).join(",")},user_id&id=eq.${itemId}`, owner.token);
      assert(saved.length === 1 && saved[0].user_id === owner.id, "Saved item must derive ownership from Auth");
      for (const [field, value] of Object.entries(payload)) equal(saved[0][field], value, "Reviewed item field was not preserved");
      const inbox = await readRows(c, `extractions?select=${projection}&id=eq.${confirmId}`, owner.token);
      assert(inbox.length === 1 && inbox[0].candidate_status === "confirmed", "Confirmed status not visible in inbox");
      equal(inbox[0].candidate, candidate, "Confirmation must retain original candidate");
      const state = await candidateState(c, confirmId);
      assert(state.candidate_status === "confirmed" && state.confirmed_item_id === itemId, "Confirmation marker and receipt not persisted");
      const events = await readRows(c, `item_events?select=item_id,user_id,type,previous_date,next_date,occurred_at&item_id=eq.${itemId}`, owner.token);
      assert(events.length === 1 && events[0].type === "created" && events[0].user_id === owner.id && events[0].previous_date === null && events[0].next_date === payload.expires_at, "Confirmation must create exactly one authoritative created event");
      assert(typeof events[0].occurred_at === "string" && Number.isFinite(Date.parse(events[0].occurred_at)), "Created event timestamp missing");
      const reminders = await readRows(c, `reminders?select=offset_days,expiry_date,state&item_id=eq.${itemId}&order=offset_days.asc`, owner.token);
      equal(reminders, [-7, -1, 0, 7].map((offset_days) => ({ offset_days, expiry_date: "2099-01-31", state: "pending" })), "Confirmation must use reminder trigger including overdue follow-ups");
      assert((await readRows(c, `items?select=id&id=eq.${itemId}`, other.token)).length === 0, "Confirmed item leaked to another account");
      assert((await readRows(c, `item_events?select=id&item_id=eq.${itemId}`, other.token)).length === 0, "Created event leaked to another account");
      assert((await readRows(c, "usage?select=count", owner.token)).length === 0, "Confirmation must not consume extraction quota again");
    });

    await step("retries return same receipt for changed or invalid payload; confirmed discard rejected", async () => {
      const before = await artifacts(c, owner);
      const changed: JsonRecord = { ...itemPayload(), title: "Synthetic changed retry" };
      for (const retry of [changed, null]) {
        const result = record(ok(await rpc(c, "confirm_extraction", owner.token, { p_extraction_id: confirmId, p_item: retry }), "Confirmation retry"));
        assert(result.itemId === itemId && result.status === "confirmed" && Object.keys(result).length === 2, "Retry must return original exact receipt");
      }
      equal(await artifacts(c, owner), before, "Retry must not add or change items, events, reminders or usage");
      assert((await readRows(c, `items?select=id&id=eq.${changed.id}`, owner.token)).length === 0, "Changed retry inserted a second item");
      denied(await rpc(c, "confirm_extraction", other.token, { p_extraction_id: confirmId, p_item: null }), [400], "P0001", "Cross-account receipt lookup", "candidate not found");
      denied(await rpc(c, "discard_extraction", owner.token, { p_extraction_id: confirmId }), [400], "P0001", "Confirmed discard", "confirmed candidate cannot be discarded");
      equal(await artifacts(c, owner), before, "Rejected confirmed discard changed artifacts");
    });

    await step("discard is idempotent; discarded and failed candidates cannot confirm", async () => {
      const before = await artifacts(c, owner);
      for (let attempt = 0; attempt < 2; attempt++) {
        equal(ok(await rpc(c, "discard_extraction", owner.token, { p_extraction_id: discardId }), "Explicit discard"), { status: "discarded" }, "Discard receipt differs");
      }
      const state = await candidateState(c, discardId);
      assert(state.candidate_status === "discarded" && state.confirmed_item_id === null, "Discard marker incorrect");
      for (const id of [discardId, failedId]) {
        denied(await rpc(c, "confirm_extraction", owner.token, { p_extraction_id: id, p_item: itemPayload() }), [400], "P0001", "Non-reviewable confirm", "candidate cannot be confirmed");
      }
      equal(ok(await rpc(c, "discard_extraction", owner.token, { p_extraction_id: failedId }), "Discard failed candidate"), { status: "discarded" }, "Failed candidate should permit explicit discard");
      equal(await artifacts(c, owner), before, "Discard or rejected confirmation created artifacts");
    });

    await step("invalid payloads and identity collision roll back all artifacts and marker", async () => {
      const before = await artifacts(c, owner);
      const state = await candidateState(c, invalidId);
      const base = itemPayload();
      const invalid: { body: unknown; code: string; message?: string }[] = [
        { body: null, code: "22023" },
        { body: [], code: "22023" },
        { body: {}, code: "22023" },
        { body: { ...base, user_id: other.id }, code: "22023" },
        { body: { ...base, history: [{ type: "renewed" }] }, code: "22023" },
        { body: { ...base, created_at: "2000-01-01" }, code: "22023" },
        { body: { ...base, title: 123 }, code: "22023" },
        { body: { ...base, id: "bad" }, code: "22023" },
        { body: { ...base, expires_at: "2099-01-31T00:00:00Z" }, code: "22023" },
        { body: { ...base, amount_minor: "12345" }, code: "22023" },
        { body: { ...base, reminder_offsets: [null] }, code: "22023" },
        { body: { ...base, timezone: "Not/AZone" }, code: "P0001", message: "invalid timezone" },
        { body: { ...base, title: " " }, code: "23514" },
        { body: { ...base, currency: null }, code: "23514" },
        { body: { ...base, anchor_day: 32 }, code: "23514" },
        { body: { ...base, expires_at: "2099-02-30" }, code: "22008" },
        { body: payload, code: "23505" },
      ];
      for (const invalidCase of invalid) {
        denied(await rpc(c, "confirm_extraction", owner.token, { p_extraction_id: invalidId, p_item: invalidCase.body }), [400, 409], invalidCase.code, "Invalid confirmation", invalidCase.message);
        equal(await candidateState(c, invalidId), state, "Invalid confirmation changed candidate marker or receipt");
        equal(await artifacts(c, owner), before, "Invalid confirmation did not roll back artifacts");
      }
    });

    await step("Free ten-item limit rejects confirmation without consuming quota or artifacts", async () => {
      const subscription = await readRows(c, "subscriptions?select=tier", quota.token);
      assert(subscription.length === 1 && subscription[0].tier === "free", "Quota account must start on Free tier");
      ok(await rest(c, "POST", "items", quota.token, Array.from({ length: 10 }, () => ({
        id: crypto.randomUUID(), title: "Synthetic Free limit fixture", status: "incomplete", reminder_offsets: [], source: "manual",
      }))), "Fill Free item limit");
      const before = await artifacts(c, quota);
      const state = await candidateState(c, quotaId);
      assert((await readRows(c, "items?select=id", quota.token)).length === 10, "Free fixture must contain ten items");
      assert((await readRows(c, "item_events?select=id", quota.token)).length === 10, "Free fixture must contain ten created events");
      denied(await rpc(c, "confirm_extraction", quota.token, { p_extraction_id: quotaId, p_item: itemPayload() }), [400], "P0001", "Free confirmation limit", "item quota exceeded");
      equal(await candidateState(c, quotaId), state, "Quota rejection changed review marker");
      equal(await artifacts(c, quota), before, "Quota rejection did not roll back item/event/reminder/usage writes");
    });

    await step("receipt survives ordinary item deletion without resurrection", async () => {
      const removed = rows(ok(await rest(c, "DELETE", `items?id=eq.${itemId}`, owner.token), "Delete confirmed item"));
      assert(removed.length === 1 && removed[0].id === itemId, "Ordinary item deletion did not remove saved item");
      const before = await artifacts(c, owner);
      const result = record(ok(await rpc(c, "confirm_extraction", owner.token, { p_extraction_id: confirmId, p_item: payload }), "Retry deleted item receipt"));
      assert(result.itemId === itemId && result.status === "confirmed", "Deleted item retry lost original receipt");
      equal(await artifacts(c, owner), before, "Deleted item retry resurrected artifacts");
      assert((await readRows(c, `items?select=id&id=eq.${itemId}`, owner.token)).length === 0, "Deleted confirmed item resurrected");
    });

    await step("deleting-account fence rejects new decisions and both receipt retries", async () => {
      const marked = rows(ok(await rest(c, "PATCH", `profiles?id=eq.${owner.id}`, c.serviceRoleKey, { deleting: true }), "Fence deleting account"));
      assert(marked.length === 1 && marked[0].deleting === true, "Deleting-account fixture fence missing");
      const before = await artifacts(c, owner);
      const states = await Promise.all([confirmId, discardId, invalidId, fencedId].map((id) => candidateState(c, id)));
      for (const id of [invalidId, confirmId]) {
        denied(await rpc(c, "confirm_extraction", owner.token, { p_extraction_id: id, p_item: id === confirmId ? null : itemPayload() }), [400], "P0001", "Deleting-account confirm", "account unavailable");
      }
      for (const id of [fencedId, discardId]) {
        denied(await rpc(c, "discard_extraction", owner.token, { p_extraction_id: id }), [400], "P0001", "Deleting-account discard", "account unavailable");
      }
      equal(await Promise.all([confirmId, discardId, invalidId, fencedId].map((id) => candidateState(c, id))), states, "Deleting-account denial changed candidate decisions");
      equal(await artifacts(c, owner), before, "Deleting-account denial changed artifacts");
    });
  } finally {
    // Attempt every registered identity even after partial setup/assertion failure.
    // Cleanup errors fail the test, but never print account data or response bodies.
    for (const id of cleanup) {
      try {
        const result = await request(c, "DELETE", `/auth/v1/admin/users/${id}`, c.serviceRoleKey);
        if ((result.status < 200 || result.status >= 300) && result.status !== 404) cleanupFailures.push(result.status);
      } catch {
        cleanupFailures.push(0);
      }
    }
    assert(cleanupFailures.length === 0, `Disposable account cleanup failed for ${cleanupFailures.length} registered identities (details withheld)`);
  }
});
