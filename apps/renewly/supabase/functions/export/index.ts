import { Backend } from "../_shared/backend.ts";
import { endpoint, exact, jsonBody } from "../_shared/http.ts";

export const handler = endpoint(async (req) => {
  const backend = new Backend(); const userId = await backend.activeUser(req);
  exact(await jsonBody(req), []);
  const tables = ["profiles", "items", "item_events", "reminders", "documents", "extractions", "subscriptions", "usage", "push_tokens", "analytics_events", "digest_outbox"];
  const entries = await Promise.all(tables.map(async (table) => [table, await backend.rows(table, userId)]));
  return { schemaVersion: 1, exportedAt: new Date().toISOString(), data: Object.fromEntries(entries) };
});
if (import.meta.main) Deno.serve(handler);
