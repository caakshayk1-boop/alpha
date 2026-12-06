import { Backend } from "../_shared/backend.ts";
import { extract } from "../_shared/extract.ts";
import { endpoint, exact, jsonBody, text, uuid } from "../_shared/http.ts";

export const handler = endpoint(async (req) => {
  const backend = new Backend(); const userId = await backend.activeUser(req);
  const body = await jsonBody(req); exact(body, ["text", "documentId"]);
  const input = text(body.text, 50000);
  const documentId = body.documentId === undefined ? null : uuid(body.documentId);
  const signedUrl = documentId ? await backend.signedDocument(userId, documentId) : null;
  await backend.quota(userId, "extraction");
  const result = await extract(input);
  const rows = await backend.insert("extractions", { user_id: userId, document_id: documentId, candidate: result.candidate, adapter: result.adapter, requires_confirmation: true });
  return { extraction: Array.isArray(rows) ? rows[0] : null, documentUrl: signedUrl, expiresIn: signedUrl ? 60 : null };
});
if (import.meta.main) Deno.serve(handler);
