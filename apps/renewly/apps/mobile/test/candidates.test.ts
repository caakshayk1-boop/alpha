import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Item } from '@renewly/domain';
vi.mock('../src/adapters/auth', () => ({ authClient: null }));
import { CandidateWriteUncertainError, createCandidateAdapter, INBOX_LIMIT, reviewCandidate } from '../src/adapters/candidates';

const account = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const id = '33333333-3333-4333-8333-333333333333';
const returnedId = '44444444-4444-4444-8444-444444444444';
const row = () => ({ id, candidate: { title: 'Private policy', expiresAt: null, amountMinor: null, currency: null,
  dateOptions: ['2027-03-04', '2027-04-03'], requiresConfirmation: true }, adapter: 'regex',
  created_at: '2026-10-07T09:00:00Z', candidate_status: 'needs_review', document_id: null });
const item: Item = { id, title: 'Reviewed policy', expiresAt: '2027-03-04', timezone: 'Europe/London', amountMinor: 100,
  currency: 'GBP', category: null, provider: null, referenceNumber: null, renewalCycle: 'annual', cycleMonths: null,
  anchorDay: 4, reminderOffsets: [7, 1], status: 'active', source: 'email', notes: null, history: [] };
function transport() {
  const getUser = vi.fn().mockResolvedValue({ data: { user: { id: account } }, error: null });
  const result = { data: [row()], error: null as unknown };
  const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), limit: vi.fn().mockImplementation(async () => result) };
  const rpc = vi.fn().mockResolvedValue({ data: { itemId: returnedId, status: 'confirmed' }, error: null });
  const invoke = vi.fn().mockResolvedValue({ data: { extraction: { ...row(), user_id: account, requires_confirmation: true } }, error: null });
  const from = vi.fn().mockReturnValue(query);
  let notify: ((event: string, session: { user: { id: string } } | null) => void) | undefined;
  const onAuthStateChange = vi.fn(callback => { notify = callback; return { data: { subscription: { unsubscribe: vi.fn() } } }; });
  const getSession = vi.fn().mockResolvedValue({ data: { session: { user: { id: account }, access_token: 'synthetic-account-token' } }, error: null });
  const db = { auth: { getUser, getSession, onAuthStateChange }, from, rpc, functions: { invoke } } as unknown as SupabaseClient;
  return { adapter: createCandidateAdapter(db), getUser, getSession, query, rpc, invoke, result, from, session: (id: string | null) => notify?.('SIGNED_IN', id ? { user: { id } } : null) };
}

describe('candidate inbox contract', () => {
  it('fails closed without configured cloud authentication', async () => {
    await expect(createCandidateAdapter(null).read(account)).rejects.toThrow('could not be loaded');
  });
  it('reads the owner-RLS pending projection with a bounded, deterministic ordering', async () => {
    const t = transport(); const inbox = await t.adapter.read(account);
    expect(t.from).toHaveBeenCalledWith('extractions');
    expect(t.query.select).toHaveBeenCalledWith('id,candidate,adapter,created_at,candidate_status,document_id');
    expect(t.query.eq.mock.calls).toEqual([['candidate_status', 'needs_review']]);
    expect(t.query.order.mock.calls).toEqual([['created_at', { ascending: false }], ['id', { ascending: false }]]);
    expect(t.query.limit).toHaveBeenCalledWith(INBOX_LIMIT + 1);
    expect(inbox.accountId).toBe(account); expect(inbox.truncated).toBe(false);
    expect(t.rpc).not.toHaveBeenCalled();
  });
  it('explicitly signals additional pending rows without presenting a complete inbox', async () => {
    const t = transport(); t.result.data = Array.from({ length: INBOX_LIMIT + 1 }, () => row());
    const inbox = await t.adapter.read(account);
    expect(inbox.candidates).toHaveLength(INBOX_LIMIT); expect(inbox.truncated).toBe(true);
  });
  it('keeps multiple source dates unresolved for the mandatory review form', () => {
    const parsed = reviewCandidate({ ...row(), candidate: { ...row().candidate, expiresAt: '2027-03-04' } });
    expect(parsed.candidate.expiresAt).toBeNull();
    expect(parsed.candidate.ambiguousDate?.options).toEqual(['2027-03-04', '2027-04-03']);
  });
  it.each([
    { candidate: { ...row().candidate, expiresAt: '2027-02-30' } },
    { candidate: { ...row().candidate, amountMinor: -1, currency: 'GBP' } },
    { candidate: { ...row().candidate, requiresConfirmation: false } },
    { candidate: { ...row().candidate, privateExtra: 'Private source text' } },
    { candidate_status: 'confirmed' },
    { privateExtra: 'Private source text' },
  ])('rejects invalid or undeclared candidate fields without disclosing their contents', async patch => {
    const t = transport(); t.result.data = [{ ...row(), ...patch } as ReturnType<typeof row>];
    await expect(t.adapter.read(account)).rejects.toThrow('The inbox could not be loaded for this account.');
  });
  it('rejects a prior account before reading any rows', async () => {
    const t = transport(); t.getUser.mockResolvedValue({ data: { user: { id: other } }, error: null });
    await expect(t.adapter.read(account)).rejects.toThrow('could not be loaded'); expect(t.from).not.toHaveBeenCalled();
  });
  it('drops a read result when the account changes during the request', async () => {
    const t = transport(); t.getUser.mockResolvedValueOnce({ data: { user: { id: account } }, error: null })
      .mockResolvedValueOnce({ data: { user: { id: other } }, error: null });
    await expect(t.adapter.read(account)).rejects.toThrow('could not be loaded');
  });
  it('drops a read even when an account switches away and back during the request', async () => {
    const t = transport(); t.session(account);
    t.query.limit.mockImplementationOnce(async () => { t.session(other); t.session(account); return t.result; });
    await expect(t.adapter.read(account)).rejects.toThrow('could not be loaded');
  });
  it('returns the actual server-confirmed item ID and sends snake_case item fields without history', async () => {
    const t = transport(); const receipt = await t.adapter.confirm(account, id, item);
    expect(receipt).toEqual({ itemId: returnedId, status: 'confirmed' });
    expect(t.rpc).toHaveBeenCalledOnce();
    expect(t.rpc.mock.calls[0]).toEqual(['confirm_extraction', { p_extraction_id: id, p_item: {
      id, title: item.title, expires_at: item.expiresAt, timezone: item.timezone, amount_minor: 100, currency: 'GBP',
      category: null, provider: null, reference_number: null, renewal_cycle: 'annual', cycle_months: null,
      anchor_day: 4, reminder_offsets: [7, 1], status: 'active', source: 'email', notes: null,
    } }]);
  });
  it('never calls an RPC for an invalid reviewed item or a changed account', async () => {
    const t = transport(); await expect(t.adapter.confirm(account, id, { ...item, expiresAt: '2027-02-30' })).rejects.toThrow('Review the item');
    t.getUser.mockResolvedValue({ data: { user: { id: other } }, error: null });
    await expect(t.adapter.confirm(account, id, item)).rejects.toThrow('Your account changed'); expect(t.rpc).not.toHaveBeenCalled();
  });
  it('fences uncertain writes until a successful fresh inbox read and never auto-retries', async () => {
    const t = transport(); t.rpc.mockRejectedValueOnce(new TypeError('private source content and provider diagnostics'));
    await expect(t.adapter.confirm(account, id, item)).rejects.toThrow(CandidateWriteUncertainError);
    await expect(t.adapter.confirm(account, id, item)).rejects.toThrow('Reload the inbox'); expect(t.rpc).toHaveBeenCalledTimes(1);
    t.result.error = { message: 'private source content' };
    await expect(t.adapter.read(account)).rejects.toThrow('could not be loaded');
    await expect(t.adapter.discard(account, id)).rejects.toThrow('Reload the inbox'); expect(t.rpc).toHaveBeenCalledTimes(1);
    t.result.error = null; await t.adapter.read(account);
    expect((await t.adapter.confirm(account, id, item)).itemId).toBe(returnedId); expect(t.rpc).toHaveBeenCalledTimes(2);
  });
  it('treats malformed receipts and account changes after dispatch as uncertain', async () => {
    const t = transport(); t.rpc.mockResolvedValueOnce({ data: { status: 'confirmed', itemId: 'private invalid value' }, error: null });
    await expect(t.adapter.confirm(account, id, item)).rejects.toThrow(CandidateWriteUncertainError);
    await t.adapter.read(account);
    t.getUser.mockResolvedValueOnce({ data: { user: { id: account } }, error: null }).mockResolvedValueOnce({ data: { user: { id: other } }, error: null });
    await expect(t.adapter.confirm(account, id, item)).rejects.toThrow(CandidateWriteUncertainError);
    expect(t.rpc).toHaveBeenCalledTimes(2);
  });
  it('requires a new read after an in-flight write fails, even if an earlier overlapping read succeeded', async () => {
    const t = transport();
    t.rpc.mockImplementationOnce(async () => { await t.adapter.read(account); throw new TypeError('network failure'); });
    await expect(t.adapter.confirm(account, id, item)).rejects.toThrow(CandidateWriteUncertainError);
    await expect(t.adapter.confirm(account, id, item)).rejects.toThrow('Reload the inbox'); expect(t.rpc).toHaveBeenCalledTimes(1);
  });
  it('uses only the discard RPC and requires its exact discarded receipt', async () => {
    const t = transport(); t.rpc.mockResolvedValue({ data: { status: 'discarded' }, error: null });
    await expect(t.adapter.discard(account, id)).resolves.toEqual({ status: 'discarded' });
    expect(t.rpc).toHaveBeenCalledWith('discard_extraction', { p_extraction_id: id });
  });
  it('retains the text extraction ID rather than inserting a second unrelated item', async () => {
    const t = transport(); const result = await t.adapter.extractText(account, 'Source text');
    expect(result.id).toBe(id); expect(result.candidate.expiresAt).toBeNull(); expect(t.rpc).not.toHaveBeenCalled();
    expect(t.invoke).toHaveBeenCalledWith('extraction', { body: { text: 'Source text' }, headers: { Authorization: 'Bearer synthetic-account-token' } });
  });
  it('does not send source text when the active session changed before dispatch', async () => {
    const t = transport();
    t.getSession.mockResolvedValue({ data: { session: { user: { id: other }, access_token: 'synthetic-other-token' } }, error: null });
    await expect(t.adapter.extractText(account, 'Source text')).rejects.toThrow('Text capture could not be confirmed');
    expect(t.invoke).not.toHaveBeenCalled();
  });
});
