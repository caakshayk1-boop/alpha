import type { Item, ExtractionCandidate } from '@renewly/domain';
import { useSyncExternalStore } from 'react';
export type CaptureDraft = { base: Item; ambiguousDate: ExtractionCandidate['ambiguousDate']; notice: string | null; candidateId?: string; accountId?: string };
// Ephemeral review data is never written until mandatory confirmation. No document content in route URLs.
let draft: CaptureDraft | null = null;
const listeners = new Set<() => void>();
export const getCaptureDraft = () => draft;
export const setCaptureDraft = (value: CaptureDraft | null) => { draft = value; listeners.forEach(listener => listener()); };
export function useCaptureDraft() { return useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, getCaptureDraft, getCaptureDraft); }
export function clearCaptureDraftForAccount(accountId: string | null) { if (draft?.accountId && draft.accountId !== accountId) setCaptureDraft(null); }
