import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import { CalendarDateSchema, CurrencySchema, ExtractionCandidateSchema, InstantSchema, ItemSchema, type Item } from '@renewly/domain';
import { authClient } from './auth';

export const INBOX_LIMIT = 50;
const CandidateSchema = z.object({
  title: z.string().trim().min(1).max(200), expiresAt: CalendarDateSchema.nullable(),
  amountMinor: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).nullable(), currency: CurrencySchema.nullable(),
  dateOptions: z.array(CalendarDateSchema).max(20), requiresConfirmation: z.literal(true),
}).strict().refine(c => (c.amountMinor === null) === (c.currency === null));
const RowSchema = z.object({
  id: z.string().uuid(), candidate: CandidateSchema, adapter: z.enum(['regex', 'model', 'unavailable']),
  created_at: InstantSchema, candidate_status: z.literal('needs_review'), document_id: z.string().uuid().nullable(),
}).strict();
const ConfirmReceipt = z.object({ itemId: z.string().uuid(), status: z.literal('confirmed') }).strict();
const DiscardReceipt = z.object({ status: z.literal('discarded') }).strict();
export type PendingCandidate = { id: string; candidate: z.infer<typeof ExtractionCandidateSchema>; adapter: z.infer<typeof RowSchema>['adapter']; createdAt: string; documentId: string | null };
export type CandidateInbox = { accountId: string; candidates: PendingCandidate[]; truncated: boolean };

export class CandidateWriteUncertainError extends Error {
  constructor() { super('The candidate write could not be confirmed. It was not retried. Reload the inbox before reviewing it again.'); }
}
export function reviewCandidate(value: unknown): PendingCandidate {
  const row = RowSchema.parse(value);
  // Multiple interpretations never silently become an expiry.
  const options = [...new Set(row.candidate.dateOptions)];
  const needsChoice = options.length > 1;
  return { id: row.id, adapter: row.adapter, createdAt: row.created_at, documentId: row.document_id,
    candidate: ExtractionCandidateSchema.parse({ title: row.candidate.title, amountMinor: row.candidate.amountMinor, currency: row.candidate.currency, requiresConfirmation: true,
      expiresAt: needsChoice ? null : row.candidate.expiresAt,
      ambiguousDate: needsChoice ? { text: 'Source date interpretations', options } : null,
      category: null, provider: null, referenceNumber: null, notes: null,
    }),
  };
}

/** Injectable transport for contract tests; no candidate data is persisted or logged. */
export function createCandidateAdapter(db: SupabaseClient | null) {
  const blocked = new Set<string>();
  let sessionEpoch = 0;
  let sessionAccount: string | null | undefined;
  db?.auth.onAuthStateChange((_event, session) => {
    const account = session?.user.id ?? null;
    if (sessionAccount !== account) { sessionAccount = account; ++sessionEpoch; }
  });
  const key = (accountId: string, id: string) => `${accountId}/${id}`;
  async function assertAccount(accountId: string, expectedEpoch?: number) {
    if (!db || !z.string().uuid().safeParse(accountId).success) throw new Error('Open a signed-in cloud notebook to use the inbox.');
    const identity = await db.auth.getUser();
    if (identity.error || identity.data.user?.id !== accountId || (expectedEpoch !== undefined && sessionEpoch !== expectedEpoch)) throw new Error('Your account changed. Reopen your cloud notebook.');
  }
  async function read(accountId: string): Promise<CandidateInbox> {
    try {
      await assertAccount(accountId);
      const epoch = sessionEpoch;
      const result = await db!.from('extractions').select('id,candidate,adapter,created_at,candidate_status,document_id')
        .eq('candidate_status', 'needs_review')
        .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(INBOX_LIMIT + 1);
      if (result.error) throw new Error();
      const rows = z.array(RowSchema).max(INBOX_LIMIT + 1).parse(result.data);
      const candidates = rows.slice(0, INBOX_LIMIT).map(reviewCandidate);
      await assertAccount(accountId, epoch);
      // Only an authoritative fresh inbox read unlocks uncertain writes.
      for (const entry of blocked) if (entry.startsWith(`${accountId}/`)) blocked.delete(entry);
      return { accountId, candidates, truncated: rows.length > INBOX_LIMIT };
    } catch { throw new Error('The inbox could not be loaded for this account. Reopen the cloud notebook or reload the inbox.'); }
  }
  async function mutate<T>(accountId: string, id: string, rpc: string, args: Record<string, unknown>, schema: z.ZodType<T>): Promise<T> {
    if (!z.string().uuid().safeParse(id).success) throw new Error('Invalid candidate. Reload the inbox.');
    if (blocked.has(key(accountId, id))) throw new Error('Reload the inbox before attempting this candidate again.');
    await assertAccount(accountId);
    const epoch = sessionEpoch;
    blocked.add(key(accountId, id));
    try {
      const result = await db!.rpc(rpc, args);
      if (result.error) throw new Error();
      const receipt = schema.parse(result.data);
      await assertAccount(accountId, epoch);
      return receipt;
    } catch { blocked.add(key(accountId, id)); throw new CandidateWriteUncertainError(); }
  }
  return { read, assertAccount,
    extractText: async (accountId: string, text: string): Promise<PendingCandidate> => {
      try {
        await assertAccount(accountId);
        const epoch = sessionEpoch;
        const session = await db!.auth.getSession();
        if (session.error || session.data.session?.user.id !== accountId || !session.data.session.access_token || sessionEpoch !== epoch) throw new Error();
        // Pin the reviewed account token: the SDK's default auth lookup may
        // otherwise send A's source text as B if the account switches at dispatch.
        const result = await db!.functions.invoke('extraction', { body: { text }, headers: { Authorization: `Bearer ${session.data.session.access_token}` } });
        if (result.error) throw new Error();
        // The endpoint returns the inserted row with additional server fields.
        // Select only the inbox contract before applying its strict schema.
        const envelope = z.object({ extraction: RowSchema.strip() }).parse(result.data);
        const row = reviewCandidate(envelope.extraction);
        await assertAccount(accountId, epoch);
        return row;
      } catch { throw new Error('Text capture could not be confirmed for this account. Check the inbox before submitting it again.'); }
    },
    confirm: async (accountId: string, id: string, item: Item) => {
      const parsed = ItemSchema.safeParse(item);
      if (!parsed.success) throw new Error('Review the item fields before confirming.');
      const i = parsed.data;
      return mutate(accountId, id, 'confirm_extraction', { p_extraction_id: id, p_item: {
        id: i.id, title: i.title, expires_at: i.expiresAt, timezone: i.timezone, amount_minor: i.amountMinor,
        currency: i.amountMinor === null ? null : i.currency, category: i.category, provider: i.provider,
        reference_number: i.referenceNumber, renewal_cycle: i.renewalCycle, cycle_months: i.renewalCycle === 'custom' ? i.cycleMonths : null,
        anchor_day: i.expiresAt ? i.anchorDay : null, reminder_offsets: i.reminderOffsets, status: i.status, source: i.source, notes: i.notes,
      } }, ConfirmReceipt);
    },
    discard: (accountId: string, id: string) => mutate(accountId, id, 'discard_extraction', { p_extraction_id: id }, DiscardReceipt),
  };
}
export const candidateAdapter = createCandidateAdapter(authClient);
