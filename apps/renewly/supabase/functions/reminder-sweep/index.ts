import { Backend } from "../_shared/backend.ts";
import { endpoint, env, exact, HttpError, jsonBody, object, rawBody, secureEndpoint, systemAuth, text, uuid } from "../_shared/http.ts";

export const handler = endpoint(async (req) => {
  systemAuth(req); exact(await jsonBody(req), []);
  // Validate notifier before claiming any work. This is a server-owned gateway
  // contract, not a pretend implementation of APNs, FCM or email routing.
  const notifierUrl = secureEndpoint("NOTIFIER_GATEWAY_URL");
  const key = env("NOTIFIER_GATEWAY_KEY");
  if (key.length < 32) throw new HttpError(503, "notifier_unconfigured");
  const backend = new Backend();
  const claimValue = await backend.rpc("claim_digest", { p_lease_seconds: 120 });
  if (claimValue === null) return { processed: 0 };
  const claim = object(claimValue); const id = uuid(claim.id); const lease = uuid(claim.leaseToken);
  const payloadValue = await backend.rpc("begin_digest", { p_id: id, p_lease_token: lease });
  if (payloadValue === null) return { processed: 0, stale: true };
  const payload = object(payloadValue);
  let outcome: "delivered" | "failed" | "ambiguous" = "ambiguous"; let receipt: string | null = null;
  if (!Array.isArray(payload.tokens) || payload.tokens.length === 0) outcome = "failed";
  else {
    try {
      const response = await fetch(notifierUrl, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(20000),
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, "Idempotency-Key": id },
        body: JSON.stringify({ digestId: id, localDay: claim.localDay, tokens: payload.tokens, count: payload.count }),
      });
      // An HTTP error cannot establish whether a provider delivered. Never
      // auto-retry an external attempt, even with an idempotency header.
      const raw = await rawBody(response, 2048);
      if (response.ok && raw.length <= 2048) {
        const result = object(JSON.parse(raw)); exact(result, ["accepted", "receipt"]);
        if (result.accepted === true) { receipt = text(result.receipt, 512); outcome = "delivered"; }
        else if (result.accepted === false) outcome = "failed";
      }
    } catch { outcome = "ambiguous"; }
  }
  await backend.rpc("finish_digest", { p_id: id, p_lease_token: lease, p_outcome: outcome, p_receipt: receipt });
  return { processed: 1, digestId: id, outcome };
}, false);
if (import.meta.main) Deno.serve(handler);
