import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import { CalendarDateSchema, CurrencySchema, ExtractionCandidateSchema, type ExtractionCandidate } from '@renewly/domain';
import { authClient } from './auth';
import { candidateAdapter, type CandidateInbox, type PendingCandidate } from './candidates';

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const MimeSchema = z.enum(['application/pdf', 'image/jpeg', 'image/png', 'text/plain']);
export const CLOUD_CAPTURE_CONSENT = 'Only confirm if you want to send this document’s bytes to the configured cloud service for processing. Successful captures default to deleting the uploaded original; interrupted uploads may require cleanup. Extracted fields and document metadata remain in your account, including after discard, until account deletion. A previously retained duplicate is not changed by this request. OCR and PDF text extraction are unavailable in this build, so images and PDFs still need manual entry. Review every field before saving. You can cancel and enter details manually without uploading.';
const UNAVAILABLE_NOTICE = 'OCR/PDF text extraction is unavailable in this build. Enter the fields manually and review before saving.';
const READY_NOTICE = 'Candidate only. Verify every field against the source before saving.';
const ResponseSchema = z.object({
  document: z.object({ id: z.string().uuid(), mimeType: MimeSchema, sizeBytes: z.number().int().min(1).max(MAX_DOCUMENT_BYTES), contentHash: z.string().regex(/^[a-f0-9]{64}$/), retention: z.enum(['ephemeral', 'retained']), storageAvailable: z.boolean() }).strict(),
  extraction: z.object({ candidate: z.object({ title: z.string().trim().min(1).max(200), expiresAt: CalendarDateSchema.nullable(), amountMinor: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).nullable(), currency: CurrencySchema.nullable(), dateOptions: z.array(CalendarDateSchema).max(20), requiresConfirmation: z.literal(true) }).strict().refine(c => (c.amountMinor === null) === (c.currency === null)), adapter: z.enum(['regex', 'model', 'unavailable']), requiresConfirmation: z.literal(true), status: z.enum(['ready', 'unavailable']), notice: z.string().max(1000) }).strict(),
  deduplicated: z.boolean(),
}).strict().refine(r => (r.extraction.adapter === 'unavailable') === (r.extraction.status === 'unavailable'))
  .refine(r => r.document.retention !== 'ephemeral' || !r.document.storageAvailable)
  .refine(r => r.deduplicated || r.document.retention === 'ephemeral');

export type VaultCaptureResult = { candidate: ExtractionCandidate; documentId: string; notice: string; status: 'ready' | 'unavailable'; deduplicated: boolean };
export type VaultInput = { uri: string; mimeType: string | null | undefined; sizeBytes?: number | null };
export type PreparedVaultCapture = { accountId: string; mimeType: string; sizeBytes?: number | null; submit: (confirmed: boolean) => Promise<VaultCaptureResult & { pending: PendingCandidate }> };
export class VaultCaptureError extends Error {}
export class VaultCaptureUncertainError extends VaultCaptureError {
  constructor() { super('Cloud capture could not be confirmed. It was not retried. Open the candidate inbox, then read and review a fresh inbox here before selecting another document.'); }
}
const accountError = () => new VaultCaptureError('Your notebook or account changed. Select the document again in the intended notebook.');
const recoveryError = () => new VaultCaptureError('Read and review a fresh candidate inbox before selecting another document.');
function checkSize(size: number) {
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_DOCUMENT_BYTES) throw new VaultCaptureError('Choose a nonempty document no larger than 10 MiB.');
}

/** Accumulate at most 10 MiB, cancelling immediately when the stream exceeds the cap. */
export async function readBoundedDocument(source: { body?: ReadableStream<Uint8Array> | null; arrayBuffer: () => Promise<ArrayBuffer> }, knownSize?: number | null): Promise<ArrayBuffer> {
  if (knownSize != null) checkSize(knownSize);
  if (!source.body) {
    if (knownSize == null) throw new VaultCaptureError('The document size could not be checked safely. Enter details manually.');
    const bytes = await source.arrayBuffer(); checkSize(bytes.byteLength); return bytes;
  }
  const reader = source.body.getReader(); const chunks: Uint8Array[] = []; let length = 0;
  try {
    while (true) {
      const next = await reader.read(); if (next.done) break;
      length += next.value.byteLength;
      if (length > MAX_DOCUMENT_BYTES) throw new VaultCaptureError('Choose a nonempty document no larger than 10 MiB.');
      chunks.push(next.value);
    }
    checkSize(length);
    const bytes = new Uint8Array(length); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return bytes.buffer;
  } catch (error) { try { await reader.cancel(); } catch { /* no diagnostics contain document paths */ } throw error; }
  finally { reader.releaseLock(); }
}

async function readSelectedFile(input: VaultInput): Promise<ArrayBuffer> {
  // Expo's supported File API reads native file/content URIs; fetch cannot reliably do so.
  if (/^(file|content):/.test(input.uri)) {
    const { File } = await import('expo-file-system'); const file = new File(input.uri);
    return readBoundedDocument({ body: file.stream(), arrayBuffer: () => file.arrayBuffer() }, input.sizeBytes);
  }
  if (!/^(blob|data):/.test(input.uri)) throw new VaultCaptureError('The selected document cannot be read locally. Enter details manually.');
  const file = await fetch(input.uri);
  if (!file.ok) throw new VaultCaptureError('The selected document could not be read. Enter details manually.');
  return readBoundedDocument(file, input.sizeBytes);
}

function candidate(value: z.infer<typeof ResponseSchema>['extraction']['candidate']): ExtractionCandidate {
  return ExtractionCandidateSchema.parse({
    title: value.title, expiresAt: value.dateOptions.length > 1 ? null : value.expiresAt,
    amountMinor: value.amountMinor, currency: value.currency, ambiguousDate: value.dateOptions.length > 1 ? { text: 'Source date interpretations', options: value.dateOptions } : null,
    category: null, provider: null, referenceNumber: null, notes: null, requiresConfirmation: true,
  });
}

/** Injectable I/O, one-shot consent, pinned authentication and recovery survive screen remounts. */
export function createVaultAdapter(db: SupabaseClient | null, io: { readFile: (input: VaultInput) => Promise<ArrayBuffer>; readInbox: (accountId: string) => Promise<CandidateInbox> }) {
  let epoch = 0; let sessionAccount: string | null | undefined;
  const blocked = new Map<string, number>(); const inFlight = new Set<string>(); let revision = 0;
  const approvedRecovery = new Set<string>();
  db?.auth.onAuthStateChange((_event, session) => {
    const account = session?.user.id ?? null;
    if (sessionAccount !== account) { sessionAccount = account; ++epoch; }
  });
  const fence = (accountId: string) => { blocked.set(accountId, ++revision); };
  async function identity(accountId: string, expectedEpoch: number, current: () => boolean) {
    if (!db || !current() || epoch !== expectedEpoch) throw accountError();
    // Pin the token to A. invoke's default auth lookup could otherwise dispatch A's bytes as B.
    const session = await db.auth.getSession();
    const token = session.data.session?.access_token;
    if (session.error || session.data.session?.user.id !== accountId || !token) throw accountError();
    const user = await db.auth.getUser(token);
    if (user.error || user.data.user?.id !== accountId || !current() || epoch !== expectedEpoch) throw accountError();
    return token;
  }
  function prepare(accountId: string, value: VaultInput, current: () => boolean = () => true): PreparedVaultCapture {
    if (!db || !z.string().uuid().safeParse(accountId).success) throw new VaultCaptureError('Open a signed-in cloud notebook before uploading.');
    if (blocked.has(accountId) || inFlight.has(accountId)) throw recoveryError();
    const mimeType = (value.mimeType ?? '').split(';', 1)[0].trim().toLowerCase();
    if (!MimeSchema.safeParse(mimeType).success) throw new VaultCaptureError('This file type is unavailable. Choose a PDF, JPEG, PNG or plain-text file.');
    if (value.sizeBytes != null) checkSize(value.sizeBytes);
    const input: VaultInput = { uri: value.uri, mimeType, sizeBytes: value.sizeBytes };
    const selectedEpoch = epoch; let used = false;
    return { accountId, mimeType, sizeBytes: input.sizeBytes, submit: async confirmed => {
      if (confirmed !== true) throw new VaultCaptureError('Confirm cloud processing before uploading this document.');
      if (used) throw new VaultCaptureError('Select the document again and review cloud processing before uploading.');
      used = true;
      if (blocked.has(accountId) || inFlight.has(accountId)) throw recoveryError();
      let dispatched = false;
      inFlight.add(accountId);
      try {
        await identity(accountId, selectedEpoch, current);
        if (!current() || epoch !== selectedEpoch) throw accountError();
        const body = await io.readFile(input); checkSize(body.byteLength);
        const token = await identity(accountId, selectedEpoch, current);
        if (!current() || epoch !== selectedEpoch) throw accountError();
        dispatched = true; fence(accountId);
         const recover = approvedRecovery.delete(accountId);
         const result = await db.functions.invoke('document-ingest', { body, headers: { Authorization: `Bearer ${token}`, 'content-type': mimeType, 'x-file-name': 'Captured document', 'x-retain-document': 'false', ...(recover ? { 'x-document-recover': 'true' } : {}) } });
        if (result.error) throw new Error();
        await identity(accountId, selectedEpoch, current);
        const parsed = ResponseSchema.parse(result.data);
        if (parsed.document.mimeType !== mimeType || parsed.document.sizeBytes !== body.byteLength) throw new Error();
        const inbox = await io.readInbox(accountId);
        await identity(accountId, selectedEpoch, current);
        const pending = inbox.accountId === accountId ? inbox.candidates.find(row => row.documentId === parsed.document.id) : undefined;
        if (!pending) throw new Error();
         blocked.delete(accountId);
        return { candidate: candidate(parsed.extraction.candidate), documentId: parsed.document.id, notice: parsed.extraction.status === 'unavailable' ? UNAVAILABLE_NOTICE : READY_NOTICE, status: parsed.extraction.status, deduplicated: parsed.deduplicated, pending };
      } catch (error) {
        if (dispatched) { fence(accountId); throw new VaultCaptureUncertainError(); }
        if (error instanceof VaultCaptureError) throw error;
        throw new VaultCaptureError('The document could not be read for this account. Nothing was uploaded. Select it again or enter details manually.');
      } finally { inFlight.delete(accountId); }
    } };
  }
  async function recover(accountId: string, current: () => boolean = () => true) {
    const expectedEpoch = epoch; const expectedBlock = blocked.get(accountId);
    try {
      if (inFlight.has(accountId)) throw new Error();
      await identity(accountId, expectedEpoch, current);
      const inbox = await io.readInbox(accountId);
      await identity(accountId, expectedEpoch, current);
      if (inbox.accountId !== accountId || blocked.get(accountId) !== expectedBlock || inFlight.has(accountId)) throw new Error();
      return { inbox, resume: async () => {
        await identity(accountId, expectedEpoch, current);
        if (blocked.get(accountId) !== expectedBlock || inFlight.has(accountId)) throw recoveryError();
        blocked.delete(accountId);
        approvedRecovery.add(accountId);
      } };
    } catch { throw new VaultCaptureError('A fresh inbox could not be loaded for this account. Uploads remain paused. Open the inbox or enter details manually.'); }
  }
  return { prepare, recover, needsRecovery: (accountId: string) => blocked.has(accountId), fence };
}
export const vaultAdapter = createVaultAdapter(authClient, { readFile: readSelectedFile, readInbox: accountId => candidateAdapter.read(accountId) });
