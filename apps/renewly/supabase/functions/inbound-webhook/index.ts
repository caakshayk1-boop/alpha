import { Backend } from "../_shared/backend.ts";
import { extract } from "../_shared/extract.ts";
import {
  endpoint,
  env,
  exact,
  HttpError,
  object,
  rawBody,
  text,
} from "../_shared/http.ts";
import { sha256, verifyWebhook } from "../_shared/webhook.ts";

export const handler = endpoint(async (req) => {
  // Requires a trusted normalization gateway implementing this exact signed
  // JSON contract. Raw provider webhooks / arbitrary MIME are rejected.
  if (env("INBOUND_ADAPTER") !== "signed-json-v1") {
    throw new HttpError(503, "webhook_unconfigured");
  }
  const secret = env("INBOUND_WEBHOOK_SECRET");
  if (!req.headers.get("content-type")?.startsWith("application/json")) {
    throw new HttpError(415, "json_required");
  }
  const raw = await rawBody(req);
  await verifyWebhook(
    raw,
    req.headers.get("x-renewly-timestamp"),
    req.headers.get("x-renewly-signature"),
    secret,
    Math.floor(Date.now() / 1000),
  );
  let body: Record<string, unknown>;
  try {
    body = object(JSON.parse(raw));
  } catch {
    throw new HttpError(400, "invalid_json");
  }
  exact(body, ["eventId", "routeToken", "mimeType", "text"]);
  const event = text(body.eventId, 200);
  const token = text(body.routeToken, 128, 43);
  if (!/^[A-Za-z0-9_-]+$/.test(token)) {
    throw new HttpError(400, "invalid_route_token");
  }
  if (body.mimeType !== "text/plain") {
    throw new HttpError(415, "unsupported_mime");
  }
  const input = text(body.text, 50000);
  const backend = new Backend();
  const reservation = object(
    await backend.rpc("reserve_inbound", {
      p_event: event,
      p_token_hash: await sha256(token),
      p_payload_hash: await sha256(input),
    }),
  );
  const status = text(reservation.status, 32);
  if (reservation.shouldProcess !== true) {
    return {
      received: status !== "recovery_required",
      duplicate: reservation.duplicate === true,
      status,
      requiresConfirmation: status === "candidate_created",
    };
  }

  try {
    const result = await extract(input);
    await backend.inboundExtraction(
      text(reservation.userId, 36),
      event,
      result.candidate,
      result.adapter,
    );
    const completed = object(
      await backend.rpc("complete_inbound", { p_event: event }),
    );
    return {
      received: true,
      status: text(completed.status, 32),
      recovered: reservation.recovered === true,
      requiresConfirmation: true,
    };
  } catch {
    // The receipt lease and attempt bound make this retryable without allowing
    // an unbounded or invisible reprocessing loop. If this update cannot be
    // persisted, the expired lease remains the recovery fence.
    await backend.rpc("fail_inbound", {
      p_event: event,
      p_error: "candidate_processing_failed",
    });
    return {
      received: false,
      status: "recovery_required",
      requiresConfirmation: true,
    };
  }
}, false);
if (import.meta.main) Deno.serve(handler);
