import { HttpError, rawBytes } from "../functions/_shared/http.ts";
import { contentHash, documentMime, fallbackCandidate, retentionMode, textContent, validateDocumentContent } from "../functions/_shared/vault.ts";

function assert(value: unknown, message = "assertion failed"): asserts value { if (!value) throw new Error(message); }
function equal(actual: unknown, expected: unknown) { assert(JSON.stringify(actual) === JSON.stringify(expected), `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); }
async function rejects(run: () => unknown | Promise<unknown>, code: string) { try { await run(); } catch (error) { assert(error instanceof HttpError && error.code === code); return; } throw new Error(`expected ${code}`); }

Deno.test("vault validates supported MIME types and explicit retention choices", async () => {
  equal(documentMime("text/plain; charset=utf-8"), "text/plain");
  equal(retentionMode(null), "ephemeral");
  equal(retentionMode("true"), "retained");
  await rejects(() => documentMime("text/html"), "unsupported_document_type");
  await rejects(() => retentionMode("yes"), "invalid_retention_choice");
});

Deno.test("vault hashes bytes and only exposes text extraction where supported", async () => {
  const bytes = new TextEncoder().encode("Expires 2027-01-01");
  equal(await contentHash(bytes), "80ffcec89221a1fa18156671e902ab13c2ad1db50b5fdb29eaf118ac7e2ce0d2");
  equal(textContent("text/plain", bytes), "Expires 2027-01-01");
  equal(textContent("image/png", bytes), null);
  equal(fallbackCandidate("folder\\invoice.pdf").title, "folder invoice.pdf");
  equal(fallbackCandidate("\u0000").title, "Captured document");
});

Deno.test("vault raw body enforces the binary size boundary", async () => {
  const request = new Request("https://test", { method: "POST", body: new Uint8Array([1, 2, 3]) });
  equal([...await rawBytes(request, 3)], [1, 2, 3]);
  const tooLarge = new Request("https://test", { method: "POST", body: new Uint8Array([1, 2, 3, 4]) });
  await rejects(() => rawBytes(tooLarge, 3), "body_too_large");
});

Deno.test("vault rejects MIME/content mismatches and binary text before ingestion", async () => {
  const pdf = new TextEncoder().encode("%PDF-1.7\n");
  const jpeg = new Uint8Array([255, 216, 255, 224]);
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  validateDocumentContent("application/pdf", pdf);
  validateDocumentContent("image/jpeg", jpeg);
  validateDocumentContent("image/png", png);
  validateDocumentContent("text/plain", new TextEncoder().encode("Receipt café\n\t2027"));
  for (const [mime, bytes] of [["text/plain", pdf], ["image/png", jpeg], ["image/jpeg", png], ["application/pdf", new TextEncoder().encode("not a pdf")], ["image/png", png.slice(0, 4)], ["text/plain", new Uint8Array([0])], ["text/plain", new Uint8Array([255])]] as const) {
    await rejects(() => validateDocumentContent(mime, bytes), "document_content_mismatch");
  }
});
