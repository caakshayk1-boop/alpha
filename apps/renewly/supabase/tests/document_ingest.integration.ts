/** Run only through scripts/local-backend-check.ts against its disposable stack. */
import { object } from "../functions/_shared/http.ts";

function assert(value: unknown, label: string): asserts value { if (!value) throw new Error(label); }

Deno.test("real concurrent document RPC reservations issue one owner token and fence supersession", async () => {
  const origin = Deno.env.get("TEST_SUPABASE_URL");
  const key = Deno.env.get("TEST_SUPABASE_SERVICE_ROLE_KEY");
  assert(origin && key, "Disposable integration configuration required");
  const url = new URL(origin);
  assert(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) && !url.username && !url.password && url.pathname === "/", "Only a loopback disposable backend is allowed");
  const user = crypto.randomUUID();
  async function request(path: string, body?: unknown, method = "POST") {
    try {
      const response = await fetch(`${url.origin}${path}`, { method, headers: {
        apikey: key!, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=representation",
      }, body: body === undefined ? undefined : JSON.stringify(body), redirect: "error", signal: AbortSignal.timeout(15000) });
      const payload = await response.json();
      return { status: response.status, payload };
    } catch { throw new Error("Integration transport failed (details withheld)"); }
  }
  const reserve = (recover = false) => request("/rest/v1/rpc/reserve_document_ingest", {
    p_user: user, p_content_hash: "a".repeat(64), p_mime_type: "text/plain", p_size: 18, p_retention: "retained", p_recover: recover,
  });
  try {
    const created = await request("/auth/v1/admin/users", { id: user, email: `document-${user}@example.invalid`, password: crypto.randomUUID(), email_confirm: true });
    assert(created.status === 200 || created.status === 201, "Create disposable account");
    const results = await Promise.all(Array.from({ length: 16 }, () => reserve()));
    assert(results.every((result) => result.status === 200), "Every concurrent RPC resolves successfully");
    const claims = results.map((result) => object(result.payload));
    const owners = claims.filter((claim) => claim.claimed === true);
    assert(owners.length === 1, "Exactly one real concurrent caller receives an owner lease");
    const owner = owners[0]; const document = object(owner.document);
    assert(claims.filter((claim) => claim.claimed !== true).every((claim) => claim.state === "in_progress" && claim.lease_token === null && object(claim.document).id === document.id), "Every loser has the same document and no upload/cleanup capability");
    const liveRecover = await reserve(true);
    assert(object(liveRecover.payload).state === "in_progress", "Explicit recovery cannot supersede a live owner");
    const expired = await request(`/rest/v1/document_ingestions?document_id=eq.${document.id}`, { lease_until: "2000-01-01T00:00:00Z" }, "PATCH");
    assert(expired.status === 200, "Expire only the synthetic disposable lease");
    const noRetry = await reserve();
    assert(object(noRetry.payload).state === "recovery_required", "Expiry never automatically retries upload/provider work");
    const recovered = await reserve(true); const recovery = object(recovered.payload);
    assert(recovered.status === 200 && recovery.claimed === true && recovery.lease_token !== owner.lease_token, "Explicit recovery supersedes the token");
    assert(object(recovery.document).object_path !== document.object_path, "Recovery isolates the uncertain old object path");
    const stale = await request("/rest/v1/rpc/document_ingest_step", { p_user: user, p_document: document.id, p_token: owner.lease_token, p_step: "upload", p_text: false });
    assert(stale.status >= 400, "Stale token cannot upload or obtain cleanup authority");
  } finally {
    const removed = await request(`/auth/v1/admin/users/${user}`, undefined, "DELETE");
    assert(removed.status === 200 || removed.status === 404, "Disposable account cleanup");
  }
});
