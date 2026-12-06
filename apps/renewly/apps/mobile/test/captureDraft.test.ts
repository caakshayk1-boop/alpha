import { afterEach, expect, it } from 'vitest';
import type { Item } from '@renewly/domain';
import { clearCaptureDraftForAccount, getCaptureDraft, setCaptureDraft } from '../src/data/captureDraft';
const account = '11111111-1111-4111-8111-111111111111';
const base: Item = { id: '22222222-2222-4222-8222-222222222222', title: 'Policy', expiresAt: null, timezone: 'UTC',
  amountMinor: null, currency: null, category: null, provider: null, referenceNumber: null, renewalCycle: 'none', cycleMonths: null,
  anchorDay: null, reminderOffsets: [7], status: 'incomplete', source: 'email', notes: null, history: [] };
afterEach(() => setCaptureDraft(null));
it('clears a prior-account review on logout or account switch', () => {
  setCaptureDraft({ base, notice: null, ambiguousDate: null, accountId: account, candidateId: base.id });
  clearCaptureDraftForAccount(account); expect(getCaptureDraft()?.candidateId).toBe(base.id);
  clearCaptureDraftForAccount(null); expect(getCaptureDraft()).toBeNull();
  setCaptureDraft({ base, notice: null, ambiguousDate: null, accountId: account });
  clearCaptureDraftForAccount(base.id); expect(getCaptureDraft()).toBeNull();
});
it('keeps local drafts independent of cloud candidate identity', () => {
  setCaptureDraft({ base, notice: null, ambiguousDate: null }); clearCaptureDraftForAccount(null);
  expect(getCaptureDraft()?.candidateId).toBeUndefined(); expect(getCaptureDraft()?.base).toBe(base);
});
