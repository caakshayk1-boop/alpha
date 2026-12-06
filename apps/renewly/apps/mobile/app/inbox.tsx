import React, { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { candidateAdapter, INBOX_LIMIT, type CandidateInbox, type PendingCandidate } from '../src/adapters/candidates';
import { authClient } from '../src/adapters/auth';
import { useStore } from '../src/data/store';
import { newItem } from '../src/data/items';
import { setCaptureDraft } from '../src/data/captureDraft';
import { Button, Card, Heading, Label, Notice, Screen } from '../src/ui/components';
import { ConfirmAction } from '../src/ui/ConfirmAction';

export default function Inbox() {
  const { state, cloudAccountId, discardCandidate, refreshCloud } = useStore();
  const [inbox, setInbox] = useState<CandidateInbox | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [needsRead, setNeedsRead] = useState(true);
  const [discarding, setDiscarding] = useState<PendingCandidate | null>(null);
  const active = useRef({ mode: state.mode, accountId: cloudAccountId });
  active.current = { mode: state.mode, accountId: cloudAccountId };
  const generation = useRef(0);
  const valid = (accountId: string, request: number) => active.current.mode === 'cloud' && active.current.accountId === accountId && generation.current === request;
  const load = useCallback(async () => {
    const accountId = active.current.accountId;
    const request = ++generation.current;
    setInbox(null); setDiscarding(null); setNeedsRead(true); setError('');
    if (active.current.mode !== 'cloud' || !accountId) return;
    setBusy(true);
    try {
      const result = await candidateAdapter.read(accountId);
      if (valid(accountId, request)) { setInbox(result); setNeedsRead(false); }
    } catch { if (valid(accountId, request)) setError('The inbox could not be loaded. Reload before reviewing any candidates.'); }
    finally { if (valid(accountId, request)) setBusy(false); }
  }, []);
  useFocusEffect(useCallback(() => {
    void load();
    const subscription = authClient?.auth.onAuthStateChange((_event, session) => {
      if (session?.user.id !== active.current.accountId) {
        ++generation.current; setInbox(null); setDiscarding(null); setNeedsRead(true); setBusy(false);
      }
    });
    return () => { ++generation.current; subscription?.data.subscription.unsubscribe(); };
  }, [load, state.mode, cloudAccountId]));
  function review(row: PendingCandidate) {
    if (needsRead || busy || !inbox || inbox.accountId !== cloudAccountId || state.mode !== 'cloud' || state.cloudStatus !== 'online') return;
    const candidate = row.candidate;
    setCaptureDraft({ candidateId: row.id, accountId: inbox.accountId,
      base: { ...newItem(state.preferences, row.documentId ? 'file' : 'email'), title: candidate.title,
        expiresAt: candidate.expiresAt, amountMinor: candidate.amountMinor, currency: candidate.currency,
        status: candidate.expiresAt ? 'active' : 'incomplete' }, ambiguousDate: candidate.ambiguousDate,
      notice: row.adapter === 'unavailable' ? 'Text extraction was unavailable. Enter and verify every field against the original source.' : 'Candidate only. Check every field against the original source before confirming.',
    });
    router.push('/confirm');
  }
  async function discard() {
    if (!discarding || !inbox || !cloudAccountId || needsRead || busy || state.mode !== 'cloud' || state.cloudStatus !== 'online' || inbox.accountId !== cloudAccountId) return;
    const accountId = cloudAccountId; const row = discarding; const request = generation.current;
    setBusy(true); setNeedsRead(true); setError('');
    try {
      await discardCandidate(row.id, accountId);
      if (valid(accountId, request)) await load();
    } catch {
      if (valid(accountId, request)) {
        setDiscarding(null); setError('The discard could not be confirmed. It was not retried. Reload the inbox before attempting another write.');
      }
    } finally { if (valid(accountId, request)) setBusy(false); }
  }
  const available = state.mode === 'cloud' && !!cloudAccountId;
  const visibleInbox = available && inbox?.accountId === cloudAccountId ? inbox : null;
  return <Screen title="Candidate inbox" subtitle="Incoming captures stay here until you review them. Opening a candidate never saves it.">
    {!available ? <><Notice>The candidate inbox is available only in a signed-in cloud notebook. Local demo has no incoming cloud candidates.</Notice><Button title="Back to capture" onPress={() => router.canGoBack() ? router.back() : router.replace('/capture')} /></> : <>
      <Button title={busy ? 'Loading inbox…' : 'Reload inbox'} variant="secondary" onPress={load} disabled={busy} />
      {state.cloudStatus !== 'online' && <><Notice>The cloud notebook is stale. Refresh it before confirming or discarding candidates.</Notice><Button title="Refresh cloud notebook" onPress={async () => {
        setBusy(true); setError('');
        try { await refreshCloud(); await load(); }
        catch { setError('The cloud notebook could not be refreshed. Reopen it before making changes.'); }
        finally { setBusy(false); }
      }} disabled={busy} /></>}
      {error ? <Notice error>{error}</Notice> : null}
      {needsRead && !busy && <Notice>Read the inbox again before reviewing or discarding candidates.</Notice>}
      {visibleInbox?.truncated && <Notice>Showing the newest {INBOX_LIMIT} pending candidates. More remain on the server; review or discard these and reload to see older candidates.</Notice>}
      {visibleInbox && !visibleInbox.candidates.length && <Notice>No candidates need review in this account.</Notice>}
      {visibleInbox?.candidates.map(row => <Card key={row.id}>
        <Heading>{row.candidate.title}</Heading><Label subdued>{row.candidate.ambiguousDate ? 'Date needs an explicit choice' : row.candidate.expiresAt ?? 'Date needed'} · {row.adapter === 'unavailable' ? 'Manual review needed' : 'Needs review'}</Label>
        <Button title="Review candidate" onPress={() => review(row)} disabled={busy || needsRead || state.cloudStatus !== 'online'} />
        <Button title="Discard candidate" variant="secondary" onPress={() => setDiscarding(row)} disabled={busy || needsRead || state.cloudStatus !== 'online'} />
      </Card>)}
      <ConfirmAction visible={!!discarding && !!visibleInbox} title="Discard this candidate?" body="This removes it from the review inbox without creating an item. Check the original source before discarding." action="Discard candidate" onCancel={() => { if (!busy) setDiscarding(null); }} onConfirm={() => { void discard(); }} busy={busy} />
    </>}
  </Screen>;
}
