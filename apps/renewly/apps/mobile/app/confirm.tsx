import React, { useRef, useState } from 'react';
import { router } from 'expo-router';
import { useStore } from '../src/data/store';
import { getCaptureDraft, setCaptureDraft, useCaptureDraft } from '../src/data/captureDraft';
import { candidateAdapter } from '../src/adapters/candidates';
import { ItemForm } from '../src/ui/ItemForm';
import { Button, Notice, Screen } from '../src/ui/components';
import { t } from '../src/i18n/en';

export default function Confirm() {
  const draft = useCaptureDraft(); const { state, cloudAccountId, save, confirmCandidate } = useStore();
  const [blocked, setBlocked] = useState(false);
  const active = useRef({ mode: state.mode, accountId: cloudAccountId });
  active.current = { mode: state.mode, accountId: cloudAccountId };
  const available = draft && (draft.accountId ? (state.mode === 'cloud' && draft.accountId === cloudAccountId) : state.mode === 'demo') && (!draft.candidateId || !!draft.accountId);
  const needsRefresh = !!draft?.candidateId && state.cloudStatus !== 'online';
  return <Screen title={t('reviewTitle')} subtitle={t('reviewSub')}>
    {available && draft ? <>{draft.notice && <Notice>{draft.notice}</Notice>}{blocked || needsRefresh ? <><Notice error>{blocked ? 'The candidate write could not be confirmed. It was not retried. Reload the inbox before reviewing it again.' : 'The cloud notebook is stale. Return to the inbox and refresh the notebook before confirming.'}</Notice><Button title="Return to inbox" onPress={() => router.replace('/inbox')} /></> : <ItemForm key={draft.base.id} base={draft.base} dateOptions={draft.ambiguousDate} confirmation onSave={async item => {
      if (getCaptureDraft() !== draft || (draft.accountId ? (active.current.mode !== 'cloud' || active.current.accountId !== draft.accountId) : active.current.mode !== 'demo')) throw new Error('Your notebook changed. Capture or review the candidate again.');
      let itemId = item.id;
      if (draft.candidateId && draft.accountId) {
        try { itemId = await confirmCandidate(draft.candidateId, draft.accountId, item); }
        catch { setBlocked(true); throw new Error('Reload the inbox before reviewing this candidate again.'); }
        // The item receipt is already confirmed. A failed inbox refresh must not
        // invite another write or hide the actual item returned by the server.
        try { await candidateAdapter.read(draft.accountId); } catch { /* next inbox visit requires a fresh read */ }
      } else {
        if (draft.accountId) await candidateAdapter.assertAccount(draft.accountId);
        await save(item);
      }
      if (getCaptureDraft() !== draft || (draft.accountId && (active.current.mode !== 'cloud' || active.current.accountId !== draft.accountId))) return;
      setCaptureDraft(null); router.replace({ pathname: '/item/[id]', params: { id: itemId } });
    }} />}</> : <><Notice>The unsaved review draft is no longer available for this notebook. Capture it again to start a new confirmation.</Notice><Button title={t('capture')} onPress={() => router.replace('/capture')} /></>}
  </Screen>;
}
