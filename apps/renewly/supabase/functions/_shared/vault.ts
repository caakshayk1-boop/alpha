import { HttpError, text } from "./http.ts";
import type { Candidate } from "./extract.ts";

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
export const DOCUMENT_MIME_TYPES = new Set(["application/pdf", "image/jpeg", "image/png", "text/plain"]);

export function documentMime(value: string | null): string {
  const mime = (value ?? "").split(";", 1)[0].trim().toLowerCase();
  if (!DOCUMENT_MIME_TYPES.has(mime)) throw new HttpError(415, "unsupported_document_type");
  return mime;
}

export function retentionMode(value: string | null): "ephemeral" | "retained" {
  if (value === null || value === "false") return "ephemeral";
  if (value === "true") return "retained";
  throw new HttpError(400, "invalid_retention_choice");
}

export function documentExtension(mime: string): string {
  return ({ "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "text/plain": "txt" } as Record<string, string>)[mime];
}

/** Minimal type sniffing, not a full file parser. Never trust a MIME header alone. */
export function validateDocumentContent(mime: string, bytes: Uint8Array): void {
  const starts = (signature: number[]) => signature.every((value, index) => bytes[index] === value);
  const pdf = starts([37, 80, 68, 70, 45]); // %PDF-
  const jpeg = starts([255, 216, 255]);
  const png = starts([137, 80, 78, 71, 13, 10, 26, 10]);
  if (mime === "application/pdf" && pdf || mime === "image/jpeg" && jpeg || mime === "image/png" && png) return;
  if (mime === "text/plain" && !pdf && !jpeg && !png) {
    try {
      const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      // NUL/binary control characters are not plain text; permit tab/newlines.
      const binary = [...decoded].some((character) => {
        const code = character.codePointAt(0)!;
        return code < 32 && code !== 9 && code !== 10 && code !== 13 || code === 127;
      });
      if (!binary) return;
    } catch { /* Content-free rejection below. */ }
  }
  throw new HttpError(415, "document_content_mismatch");
}

export function recoveryChoice(value: string | null): boolean {
  if (value === null || value === "false") return false;
  if (value === "true") return true;
  throw new HttpError(400, "invalid_document_recovery_choice");
}

export async function contentHash(bytes: Uint8Array): Promise<string> {
  const payload = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const digest = await crypto.subtle.digest("SHA-256", payload);
  return [...new Uint8Array(digest)].map((part) => part.toString(16).padStart(2, "0")).join("");
}

export function fallbackCandidate(fileName: string): Candidate {
  const safeName = [...fileName].map((character) => {
    const code = character.codePointAt(0) ?? 0;
    return character === "/" || character === "\\" || code < 32 ? " " : character;
  }).join("").trim().slice(0, 200);
  return { title: safeName || "Captured document", expiresAt: null, amountMinor: null, currency: null, dateOptions: [], requiresConfirmation: true };
}

export function textContent(mime: string, bytes: Uint8Array): string | null {
  if (mime !== "text/plain") return null;
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes).slice(0, 50000); }
  catch { throw new HttpError(415, "document_encoding_unavailable"); }
}

export function fileName(value: string | null): string {
  if (value === null) return "Captured document";
  return [...text(value, 200, 1)].map((character) => {
    const code = character.codePointAt(0) ?? 0;
    return character === "/" || character === "\\" || code < 32 ? " " : character;
  }).join("").trim() || "Captured document";
}
