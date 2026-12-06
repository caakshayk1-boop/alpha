import { Backend } from "../_shared/backend.ts";
import { extract, validateCandidate, type Candidate } from "../_shared/extract.ts";
import { endpoint, HttpError, object, rawBytes, uuid } from "../_shared/http.ts";
import { contentHash, documentMime, fallbackCandidate, fileName, MAX_DOCUMENT_BYTES, recoveryChoice, retentionMode, textContent, validateDocumentContent } from "../_shared/vault.ts";

type DocumentRow = Record<string, unknown>;

function storedCandidate(row: DocumentRow | null): Candidate | null {
  if (!row || row.candidate === undefined) return null;
  try { return validateCandidate(row.candidate); } catch { return null; }
}

async function responseFor(backend: Backend, userId: string, document: DocumentRow, name: string, deduplicated: boolean, extractionId: string) {
  const documentId = uuid(document.id);
  const extractionRow = await backend.latestExtraction(userId, documentId, extractionId);
  const extraction = storedCandidate(extractionRow);
  const candidate = extraction ?? fallbackCandidate(name);
  const adapter = extraction ? extractionRow?.adapter : "unavailable";
  const unavailable = !extraction || adapter === "unavailable";
  return {
    document: { id: documentId, mimeType: document.mime_type, sizeBytes: document.size_bytes, contentHash: document.content_hash, retention: document.retention_mode, storageAvailable: document.storage_deleted_at == null },
    extraction: {
      candidate, adapter: adapter === "model" || adapter === "regex" ? adapter : "unavailable",
      requiresConfirmation: true as const, status: unavailable ? "unavailable" : "ready",
      notice: unavailable ? "OCR/PDF text extraction is unavailable in this build. Enter the fields manually and review before saving." : "Candidate only. Verify every field against the source before saving.",
    },
    deduplicated,
  };
}

const ingest = endpoint(async (req) => {
  const backend = new Backend();
  const userId = await backend.activeUser(req);
  const mimeType = documentMime(req.headers.get("content-type"));
  const retention = retentionMode(req.headers.get("x-retain-document"));
  const recover = recoveryChoice(req.headers.get("x-document-recover"));
  const name = fileName(req.headers.get("x-file-name"));
  const bytes = await rawBytes(req, MAX_DOCUMENT_BYTES);
  validateDocumentContent(mimeType, bytes); // before reservation, storage or quota
  const hash = await contentHash(bytes);
  const reservation = await backend.reserveDocument(userId, hash, mimeType, bytes.byteLength, retention, recover);
  const document = object(reservation.document);
  const documentId = uuid(document.id);
  if (reservation.claimed !== true) {
    if (reservation.state === "complete" && reservation.extraction_id) {
      return await responseFor(backend, userId, document, name, true, uuid(reservation.extraction_id));
    }
    const code = reservation.state === "in_progress" ? "document_in_progress" : reservation.state === "recovery_exhausted" ? "document_recovery_exhausted" : "document_recovery_required";
    throw new HttpError(409, code);
  }
  const token = uuid(reservation.lease_token);
  let extractionId = reservation.extraction_id ? uuid(reservation.extraction_id) : null;
  const deduplicated = reservation.deduplicated === true;
  if (!extractionId) {
    // Use original retention/type on recovery/dedupe; neither is caller mutable.
    if (document.mime_type !== mimeType || document.size_bytes !== bytes.byteLength) throw new HttpError(409, "document_recovery_required");
    await backend.uploadDocument(userId, documentId, token, bytes, mimeType);
    const text = textContent(mimeType, bytes);
    // Quota and the durable model-start boundary are atomic and token-fenced.
    await backend.documentStep(userId, documentId, token, "extract", text !== null);
    const result = text === null ? { candidate: fallbackCandidate(name), adapter: "unavailable" } : await extract(text);
    const completed = await backend.completeDocument(userId, documentId, token, result.candidate, result.adapter);
    extractionId = uuid(completed.extraction_id);
  }
  if (document.retention_mode === "ephemeral") {
    await backend.cleanupDocument(userId, documentId, token);
    document.storage_deleted_at = new Date().toISOString();
  }
  return await responseFor(backend, userId, document, name, deduplicated, extractionId);
});

export async function handler(req: Request): Promise<Response> {
  const response = await ingest(req);
  if (response.headers.has("Access-Control-Allow-Origin")) {
    response.headers.set("Access-Control-Allow-Headers", "authorization, apikey, content-type, x-file-name, x-retain-document, x-document-recover");
  }
  return response;
}

if (import.meta.main) Deno.serve(handler);
