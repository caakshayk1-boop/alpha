import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { CandidateInbox } from '../src/adapters/candidates';
vi.mock('../src/adapters/auth', () => ({ authClient: null }));
import { createVaultAdapter, MAX_DOCUMENT_BYTES, readBoundedDocument, VaultCaptureUncertainError, type VaultInput } from '../src/adapters/vault';

const account = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const id = '33333333-3333-4333-8333-333333333333';
const privateText = 'private-policy-passport-123456.pdf';
const input = { uri: `blob:${privateText}`, mimeType: 'application/pdf', sizeBytes: 3 };
const candidate = { title: 'Captured document', expiresAt: null, amountMinor: null, currency: null, dateOptions: [], requiresConfirmation: true };
const response = () => ({ document: { id, mimeType: 'application/pdf', sizeBytes: 3, contentHash: 'a'.repeat(64), retention: 'ephemeral', storageAvailable: false }, extraction: { candidate, adapter: 'unavailable', requiresConfirmation: true, status: 'unavailable', notice: privateText }, deduplicated: false });
function transport() {
  let current = account;
  const getSession = vi.fn(async () => ({ data: { session: { user: { id: current }, access_token: `${current}-token` } }, error: null }));
  const getUser = vi.fn(async () => ({ data: { user: { id: current } }, error: null }));
  let notify: ((event: string, session: { user: { id: string } } | null) => void) | undefined;
  const onAuthStateChange = vi.fn(callback => { notify = callback; return { data: { subscription: { unsubscribe: vi.fn() } } }; });
  const invoke = vi.fn().mockImplementation(async () => ({ data: response(), error: null }));
  const readFile = vi.fn(async (_input: VaultInput) => new Uint8Array([1, 2, 3]).buffer);
  const inbox: CandidateInbox = { accountId: account, truncated: false, candidates: [{ id, documentId: id, adapter: 'unavailable', createdAt: '2026-10-07T09:00:00Z', candidate: { title: 'Captured document', expiresAt: null, amountMinor: null, currency: null, ambiguousDate: null, category: null, provider: null, referenceNumber: null, notes: null, requiresConfirmation: true } }] };
  const readInbox = vi.fn(async () => inbox);
  const db = { auth: { getSession, getUser, onAuthStateChange }, functions: { invoke } } as unknown as SupabaseClient;
  const adapter = createVaultAdapter(db, { readFile, readInbox });
  const session = (value: string) => { current = value; notify?.('SIGNED_IN', { user: { id: value } }); };
  session(account);
  return { adapter, readFile, readInbox, getSession, getUser, invoke, inbox, session };
}

describe('explicit, account-bound document capture', () => {
  it('performs no reads or requests at selection or without explicit consent', async () => {
    const t = transport(); const selected = t.adapter.prepare(account, input);
    expect(t.readFile).not.toHaveBeenCalled(); expect(t.getSession).not.toHaveBeenCalled(); expect(t.invoke).not.toHaveBeenCalled();
    await expect(selected.submit(false)).rejects.toThrow('Confirm cloud processing');
    expect(t.readFile).not.toHaveBeenCalled(); expect(t.invoke).not.toHaveBeenCalled();
    const result = await selected.submit(true);
    expect(t.invoke).toHaveBeenCalledOnce(); expect(result.status).toBe('unavailable');
    expect(result.notice).toContain('OCR/PDF text extraction is unavailable'); expect(result.notice).not.toContain(privateText);
    expect(result.pending.id).toBe(id); expect(result.candidate.expiresAt).toBeNull();
    await expect(selected.submit(true)).rejects.toThrow('Select the document again'); expect(t.invoke).toHaveBeenCalledOnce();
  });
  it('sends a generic label, extract-and-delete and a token pinned to the reviewed account', async () => {
    const t = transport(); await t.adapter.prepare(account, { ...input, name: privateText } as typeof input).submit(true);
    const headers = t.invoke.mock.calls[0][1].headers;
    expect(headers).toEqual({ Authorization: `Bearer ${account}-token`, 'content-type': 'application/pdf', 'x-file-name': 'Captured document', 'x-retain-document': 'false' });
    expect(JSON.stringify(headers)).not.toContain(privateText);
    expect(t.readFile.mock.calls[0][0]).not.toHaveProperty('name');
  });
  it.each([0, -1, 1.2, NaN, Infinity, MAX_DOCUMENT_BYTES + 1])('rejects invalid declared size %s before file reads or remote dispatch', sizeBytes => {
    const t = transport(); expect(() => t.adapter.prepare(account, { ...input, sizeBytes })).toThrow('10 MiB');
    expect(t.readFile).not.toHaveBeenCalled(); expect(t.invoke).not.toHaveBeenCalled();
  });
  it('rejects invalid MIME without exposing private values or reading the file', () => {
    const t = transport(); expect(() => t.adapter.prepare(account, { ...input, mimeType: privateText })).toThrow('This file type is unavailable.');
    expect(t.readFile).not.toHaveBeenCalled(); expect(t.invoke).not.toHaveBeenCalled();
  });
  it('rejects a document selected in A after switching to B or away and back', async () => {
    for (const returnToA of [false, true]) {
      const t = transport(); const selected = t.adapter.prepare(account, input);
      t.session(other); if (returnToA) t.session(account);
      await expect(selected.submit(true)).rejects.toThrow('account changed');
      expect(t.readFile).not.toHaveBeenCalled(); expect(t.invoke).not.toHaveBeenCalled();
    }
  });
  it('checks the account after reading bytes and never dispatches A bytes to B', async () => {
    const t = transport(); const selected = t.adapter.prepare(account, input);
    t.readFile.mockImplementationOnce(async () => { t.session(other); return new Uint8Array([1, 2, 3]).buffer; });
    await expect(selected.submit(true)).rejects.toThrow('account changed'); expect(t.invoke).not.toHaveBeenCalled();
  });
  it('rejects a changed notebook even when the cloud auth identity stays the same', async () => {
    const t = transport(); let notebookCurrent = true;
    const selected = t.adapter.prepare(account, input, () => notebookCurrent);
    t.readFile.mockImplementationOnce(async () => { notebookCurrent = false; return new Uint8Array([1, 2, 3]).buffer; });
    await expect(selected.submit(true)).rejects.toThrow('notebook or account changed'); expect(t.invoke).not.toHaveBeenCalled();
  });
  it('rejects an oversized actual read before dispatch', async () => {
    const t = transport(); t.readFile.mockResolvedValueOnce(new ArrayBuffer(MAX_DOCUMENT_BYTES + 1));
    await expect(t.adapter.prepare(account, input).submit(true)).rejects.toThrow('10 MiB'); expect(t.invoke).not.toHaveBeenCalled();
  });
  it('redacts native file paths and source diagnostics from read failures', async () => {
    const t = transport(); t.readFile.mockRejectedValueOnce(new Error(`file:///private/${privateText}`));
    await expect(t.adapter.prepare(account, input).submit(true)).rejects.toThrow('Nothing was uploaded'); expect(t.invoke).not.toHaveBeenCalled();
  });
  it('keeps explicit A authorization if identity changes as the transport is dispatched, then fences A', async () => {
    const t = transport(); t.invoke.mockImplementationOnce(async () => { t.session(other); return { data: response(), error: null }; });
    await expect(t.adapter.prepare(account, input).submit(true)).rejects.toThrow(VaultCaptureUncertainError);
    expect(t.invoke.mock.calls[0][1].headers.Authorization).toBe(`Bearer ${account}-token`);
    expect(t.adapter.needsRecovery(account)).toBe(true); expect(t.readInbox).not.toHaveBeenCalled();
  });
  it('fences uncertain dispatch across new selections until a fresh inbox and explicit review', async () => {
    const t = transport(); t.invoke.mockRejectedValueOnce(new Error(privateText));
    await expect(t.adapter.prepare(account, input).submit(true)).rejects.toThrow(VaultCaptureUncertainError);
    expect(() => t.adapter.prepare(account, input)).toThrow('fresh candidate inbox'); expect(t.invoke).toHaveBeenCalledOnce();
    t.readInbox.mockRejectedValueOnce(new Error(privateText));
    await expect(t.adapter.recover(account)).rejects.toThrow('Uploads remain paused');
    expect(() => t.adapter.prepare(account, input)).toThrow('fresh candidate inbox');
    const recovery = await t.adapter.recover(account);
    expect(recovery.inbox).toEqual(t.inbox); expect(() => t.adapter.prepare(account, input)).toThrow('fresh candidate inbox');
    await recovery.resume(); expect(t.invoke).toHaveBeenCalledOnce();
    const fresh = t.adapter.prepare(account, input); expect(t.invoke).toHaveBeenCalledOnce(); await fresh.submit(true); expect(t.invoke).toHaveBeenCalledTimes(2);
    expect(t.invoke.mock.calls[1][1].headers['x-document-recover']).toBe('true');
    await t.adapter.prepare(account, input).submit(true);
    expect(t.invoke.mock.calls[2][1].headers).not.toHaveProperty('x-document-recover');
  });
  it('fences unavailable/missing inbox readback and redacts private server errors', async () => {
    const t = transport(); t.readInbox.mockRejectedValueOnce(new Error(privateText));
    await expect(t.adapter.prepare(account, input).submit(true)).rejects.toThrow(VaultCaptureUncertainError);
    expect(t.adapter.needsRecovery(account)).toBe(true); expect(t.invoke).toHaveBeenCalledOnce();
  });
  it('treats a candidate outside the current inbox page as uncertain without retrying', async () => {
    const t = transport(); t.inbox.candidates = [];
    await expect(t.adapter.prepare(account, input).submit(true)).rejects.toThrow(VaultCaptureUncertainError);
    expect(t.adapter.needsRecovery(account)).toBe(true); expect(t.invoke).toHaveBeenCalledOnce();
  });
  it('cannot unlock a later uncertain operation using an older successful recovery read', async () => {
    const t = transport(); t.adapter.fence(account); const recovery = await t.adapter.recover(account); t.adapter.fence(account);
    await expect(recovery.resume()).rejects.toThrow('fresh candidate inbox'); expect(t.adapter.needsRecovery(account)).toBe(true);
  });
  it('cannot unlock A after the account switches during inbox recovery', async () => {
    const t = transport(); t.adapter.fence(account);
    t.readInbox.mockImplementationOnce(async () => { t.session(other); return t.inbox; });
    await expect(t.adapter.recover(account)).rejects.toThrow('Uploads remain paused'); expect(t.adapter.needsRecovery(account)).toBe(true);
  });
  it.each([
    { mimeType: privateText }, { sizeBytes: -1 }, { sizeBytes: 3.5 }, { sizeBytes: MAX_DOCUMENT_BYTES + 1 }, { sizeBytes: 4 },
    { contentHash: privateText }, { retention: 'unknown' }, { retention: 'retained', storageAvailable: true }, { storageAvailable: true }, { storageAvailable: 'false' },
  ])('rejects malformed, mismatched or unsafe document metadata conservatively: %j', async patch => {
    const t = transport(); const value = response(); Object.assign(value.document, patch);
    t.invoke.mockResolvedValueOnce({ data: value, error: null });
    await expect(t.adapter.prepare(account, input).submit(true)).rejects.toThrow(VaultCaptureUncertainError);
    expect(t.adapter.needsRecovery(account)).toBe(true);
  });
  it('rejects unsafe extraction dates and availability contradictions without raw schema errors', async () => {
    const t = transport(); const value = response(); Object.assign(value.extraction.candidate, { expiresAt: privateText });
    t.invoke.mockResolvedValueOnce({ data: value, error: null });
    await expect(t.adapter.prepare(account, input).submit(true)).rejects.toThrow(VaultCaptureUncertainError);
  });
});

describe('bounded file reads', () => {
  it('cancels an unknown-size stream as soon as it exceeds 10 MiB', async () => {
    const cancel = vi.fn(); const stream = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new Uint8Array(MAX_DOCUMENT_BYTES)); controller.enqueue(new Uint8Array(1)); }, cancel });
    await expect(readBoundedDocument({ body: stream, arrayBuffer: vi.fn() })).rejects.toThrow('10 MiB'); expect(cancel).toHaveBeenCalledOnce();
  });
  it('supports unknown-size bounded streams and exact-limit files', async () => {
    for (const size of [3, MAX_DOCUMENT_BYTES]) {
      const stream = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new Uint8Array(size)); controller.close(); } });
      expect((await readBoundedDocument({ body: stream, arrayBuffer: vi.fn() })).byteLength).toBe(size);
    }
  });
  it('refuses an unbounded fallback unless a size cap is known first', async () => {
    const arrayBuffer = vi.fn(async () => new ArrayBuffer(3));
    await expect(readBoundedDocument({ arrayBuffer })).rejects.toThrow('size could not be checked'); expect(arrayBuffer).not.toHaveBeenCalled();
    await expect(readBoundedDocument({ arrayBuffer }, MAX_DOCUMENT_BYTES + 1)).rejects.toThrow('10 MiB'); expect(arrayBuffer).not.toHaveBeenCalled();
    expect((await readBoundedDocument({ arrayBuffer }, 3)).byteLength).toBe(3);
  });
});
