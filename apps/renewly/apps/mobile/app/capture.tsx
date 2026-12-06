import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { extractCandidate, type Item } from '@renewly/domain';
import { useStore } from '../src/data/store';
import { newItem } from '../src/data/items';
import { setCaptureDraft } from '../src/data/captureDraft';
import { Button, Card, Field, Label, Notice, Screen, styles } from '../src/ui/components';
import { t } from '../src/i18n/en';
import { candidateAdapter } from '../src/adapters/candidates';
import { CLOUD_CAPTURE_CONSENT, vaultAdapter, VaultCaptureError, type PreparedVaultCapture } from '../src/adapters/vault';
import { authClient } from '../src/adapters/auth';
import { ConfirmAction } from '../src/ui/ConfirmAction';

export default function Capture() {
  const { state, cloudAccountId } = useStore(); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const scope = `${state.mode}/${cloudAccountId ?? 'local'}`;
  const [input, setInput] = useState({ scope, value: '' });
  const text = input.scope === scope ? input.value : '';
  const setText = (value: string) => setInput({ scope, value });
  const [selection, setSelection] = useState<{ scope: string; source: 'photo' | 'file'; capture: PreparedVaultCapture } | null>(null);
  const [consent, setConsent] = useState<{ scope: string; kind: 'file' | 'text' } | null>(null);
  const [recovery, setRecovery] = useState<Awaited<ReturnType<typeof vaultAdapter.recover>> | null>(null);
  const generation = useRef(0); const previousScope = useRef(scope); const mounted = useRef(true); const focused = useRef(true); const working = useRef(false);
  if (previousScope.current !== scope) { previousScope.current = scope; ++generation.current; working.current = false; }
  useEffect(() => { setInput({ scope, value: '' }); setSelection(null); setConsent(null); setRecovery(null); setError(''); setBusy(false); }, [scope]);
  useFocusEffect(useCallback(() => {
    focused.current = true; working.current = false; setBusy(false);
    return () => { focused.current = false; ++generation.current; setSelection(null); setConsent(null); setRecovery(null); };
  }, []));
  useEffect(() => {
    mounted.current = true;
    const subscription = authClient?.auth.onAuthStateChange((_event, session) => {
      if (session?.user.id !== active.current.accountId) {
        ++generation.current; working.current = false; setSelection(null); setConsent(null); setRecovery(null); setBusy(false); setError('Your account changed. Select a new document in the intended notebook.');
      }
    });
    return () => { mounted.current = false; ++generation.current; subscription?.data.subscription.unsubscribe(); };
  }, []);
  const active = useRef({ mode: state.mode, accountId: cloudAccountId });
  active.current = { mode: state.mode, accountId: cloudAccountId };
  function assertScope(mode: typeof state.mode, accountId: string | null) {
    if (active.current.mode !== mode || active.current.accountId !== accountId || (mode === 'cloud' && !accountId)) throw new Error('Your notebook changed. Start this capture again.');
  }
  function manual(source: Item['source']) {
    assertScope(state.mode, cloudAccountId);
    setSelection(null); setConsent(null);
    setCaptureDraft({ ...(cloudAccountId ? { accountId: cloudAccountId } : {}), base: { ...newItem(state.preferences, source), notes: source === 'manual' ? null : 'Selected a document. Contents were not read or uploaded.' }, ambiguousDate: null, notice: t('ocrUnavailable') });
    router.push('/confirm');
  }
  const valid = (request: number) => mounted.current && focused.current && request === generation.current;
  const paused = state.mode === 'cloud' && !!cloudAccountId && vaultAdapter.needsRecovery(cloudAccountId);
  const visibleSelection = selection?.scope === scope ? selection : null;
  const visibleConsent = consent?.scope === scope ? consent.kind : null;
  const visibleRecovery = state.mode === 'cloud' && recovery?.inbox.accountId === cloudAccountId ? recovery : null;
  function begin() { if (working.current) return false; working.current = true; setError(''); setBusy(true); return true; }
  function finish(request: number) { if (valid(request)) { working.current = false; setBusy(false); } }
  function stage(source: 'photo' | 'file', asset: { uri: string; mimeType: string | null | undefined; sizeBytes?: number | null }, request: number) {
    if (!valid(request)) throw new Error();
    assertScope(state.mode, cloudAccountId);
    if (state.mode !== 'cloud') { manual(source); return; }
    if (!cloudAccountId) throw new VaultCaptureError('Open a signed-in cloud notebook before uploading.');
    const capture = vaultAdapter.prepare(cloudAccountId, asset, () => valid(request) && active.current.mode === 'cloud' && active.current.accountId === cloudAccountId);
    setSelection({ scope, source, capture });
  }
  async function pick(kind: 'camera' | 'photo' | 'file') {
    if (paused || !begin()) return;
    const request = generation.current; setSelection(null); setConsent(null);
    try {
      if (kind === 'file') {
        const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: false, multiple: false });
        if (!result.canceled) {
          const asset = result.assets[0];
          stage('file', { uri: asset.uri, mimeType: asset.mimeType, sizeBytes: asset.size }, request);
        }
      } else {
        if (kind === 'camera') {
          const permission = await ImagePicker.requestCameraPermissionsAsync();
          if (!permission.granted) throw new Error('Camera permission was not allowed. Paste text or enter details manually.');
        }
        const result = kind === 'camera' ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: .7 }) : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: .7 });
        if (!result.canceled) {
          const asset = result.assets[0];
          stage('photo', { uri: asset.uri, mimeType: asset.mimeType, sizeBytes: asset.fileSize }, request);
        }
      }
    } catch (e) { if (valid(request)) setError(e instanceof VaultCaptureError ? e.message : 'Selection could not be completed. Nothing was uploaded. Choose a document again or enter details manually.'); } finally { finish(request); }
  }
  async function uploadSelected() {
    if (!visibleSelection || !cloudAccountId || paused || !begin()) return;
    const request = generation.current; const selected = visibleSelection;
    setConsent(null); setSelection(null);
    try {
      assertScope('cloud', selected.capture.accountId);
      const result = await selected.capture.submit(true);
      if (!valid(request)) return;
      assertScope('cloud', selected.capture.accountId);
      const pending = result.pending;
      setCaptureDraft({ candidateId: pending.id, accountId: selected.capture.accountId, base: { ...newItem(state.preferences, selected.source), title: pending.candidate.title, expiresAt: pending.candidate.expiresAt, amountMinor: pending.candidate.amountMinor, currency: pending.candidate.currency, status: pending.candidate.expiresAt ? 'active' : 'incomplete' }, ambiguousDate: pending.candidate.ambiguousDate, notice: result.notice });
      router.push('/confirm');
    } catch (e) { if (valid(request)) setError(e instanceof VaultCaptureError ? e.message : 'Capture could not be confirmed. Check the candidate inbox before uploading again.'); }
    finally { finish(request); }
  }
  async function reviewText(confirmed = false) {
    if (paused || working.current) return;
    if (!text.trim()) { setError('Paste some document text first.'); return; }
    if (text.length > 30000) { setError('Keep the pasted text under 30,000 characters.'); return; }
    if (state.mode === 'cloud' && !confirmed) { setConsent({ scope, kind: 'text' }); return; }
    if (!begin()) return;
    const request = generation.current; const accountId = cloudAccountId; let dispatched = false; setConsent(null);
    try {
      assertScope(state.mode, cloudAccountId);
      if (state.mode === 'cloud' && !accountId) throw new Error();
      dispatched = state.mode === 'cloud';
      const pending = state.mode === 'cloud' && accountId ? await candidateAdapter.extractText(accountId, text) : null;
      if (!valid(request)) { if (dispatched && accountId) vaultAdapter.fence(accountId); return; }
      assertScope(state.mode, cloudAccountId);
      const candidate = pending?.candidate ?? extractCandidate(text, state.preferences.currency);
      setCaptureDraft({ ...(pending && cloudAccountId ? { candidateId: pending.id, accountId: cloudAccountId } : {}), base: { ...newItem(state.preferences), title: candidate.title, expiresAt: candidate.expiresAt, amountMinor: candidate.amountMinor, currency: candidate.currency, category: candidate.category, provider: candidate.provider, referenceNumber: candidate.referenceNumber, notes: candidate.notes, status: candidate.expiresAt ? 'active' : 'incomplete' }, ambiguousDate: candidate.ambiguousDate, notice: state.mode==='cloud'?'Text processed by the configured server extraction service. Verify every field before saving. No file was uploaded.':'Drafted locally from the text you pasted. Check the original source; no document was uploaded.' });
      router.push('/confirm');
    } catch { if (dispatched && accountId) vaultAdapter.fence(accountId); if (valid(request)) setError(dispatched ? 'Text capture could not be confirmed. Open the inbox, then read and review a fresh inbox before submitting again.' : 'The text could not be drafted. Check the source and enter details manually.'); } finally { finish(request); }
  }
  async function readRecovery() {
    if (!cloudAccountId || !begin()) return;
    const request = generation.current; const accountId = cloudAccountId; setRecovery(null); setSelection(null);
    try { const result = await vaultAdapter.recover(accountId, () => valid(request) && active.current.mode === 'cloud' && active.current.accountId === accountId); if (valid(request)) setRecovery(result); }
    catch { if (valid(request)) setError('The fresh inbox could not be read. Uploads remain paused; open the inbox or enter details manually.'); }
    finally { finish(request); }
  }
  async function resumeCapture() {
    if (!visibleRecovery || !begin()) return;
    const request = generation.current;
    try { await visibleRecovery.resume(); if (valid(request)) { setRecovery(null); setSelection(null); setText(''); } }
    catch { if (valid(request)) setError('The account or inbox changed. Read a fresh inbox before selecting again.'); }
    finally { finish(request); }
  }
  return <Screen title={t('captureTitle')} subtitle={t('captureSub')}>
    <Notice>{state.mode === 'cloud' ? 'Cloud capture is optional. Selecting a file or photo does not upload it. You must review cloud processing and confirm before sending bytes. Successful captures default to deleting the original; interrupted uploads may require cleanup. Extracted fields and metadata remain after discard until account deletion.' : 'Local capture never uploads selected files or photos. OCR/PDF extraction is unavailable; use pasted text or enter details manually.'}</Notice>
    <Field label={t('pastedText')} testID="capture-text" value={text} onChangeText={setText} multiline placeholder={'Home insurance\nExpires 03/04/2027\nUSD 120.00'} />
    <Button title={t('extract')} onPress={() => { void reviewText(); }} disabled={busy || paused} />
    <Button title="Open candidate inbox" variant="secondary" onPress={() => router.push('/inbox')} disabled={busy} />
    <View style={styles.row}><Button title={t('photo')} variant="secondary" onPress={() => pick('photo')} disabled={busy || paused} /><Button title={t('camera')} variant="secondary" onPress={() => pick('camera')} disabled={busy || paused} /><Button title={t('file')} variant="secondary" onPress={() => pick('file')} disabled={busy || paused} /></View>
    {visibleSelection && <Card><Label large>Captured document selected · {visibleSelection.capture.mimeType}</Label><Label>{visibleSelection.capture.sizeBytes == null ? 'Size will be checked before upload.' : `${(visibleSelection.capture.sizeBytes / (1024 * 1024)).toFixed(2)} MiB · 10 MiB limit`}</Label><Notice>{CLOUD_CAPTURE_CONSENT}</Notice><Button title="Review cloud upload" onPress={() => setConsent({ scope, kind: 'file' })} disabled={busy || paused} /><Button title="Clear selection" variant="secondary" onPress={() => { setSelection(null); setConsent(null); }} disabled={busy} /><Button title="Use manual entry without upload" variant="secondary" onPress={() => manual(visibleSelection.source)} disabled={busy} /></Card>}
     {paused && <Card><Notice error>Uploads are paused because a previous capture could not be confirmed. It may already be in the inbox. Check there before another submission.</Notice><Button title="Read fresh inbox before another upload" variant="secondary" onPress={readRecovery} disabled={busy} />{visibleRecovery && <><Label>Fresh inbox: {visibleRecovery.inbox.candidates.length} pending candidates{visibleRecovery.inbox.truncated ? ' (newest page only; more remain)' : ''}.</Label>{visibleRecovery.inbox.candidates.map(row => <Label key={row.id}>{row.candidate.title} · {row.adapter === 'unavailable' ? 'Manual review needed' : 'Needs review'}</Label>)}<Notice>Review these candidates in the inbox and discard or confirm as appropriate. Continue only if another submission is needed. The next explicitly confirmed upload may recover expired processing and use another capture allowance. No document is retried automatically.</Notice><Button title="I reviewed this inbox; allow a new selection" onPress={resumeCapture} disabled={busy} /></>}</Card>}
    <Notice>Photo OCR and PDF text extraction are unavailable in this build. You can paste source text or enter details manually.</Notice><Button title="Enter details manually" variant="secondary" onPress={() => manual('manual')} disabled={busy} />
    {error ? <Notice error>{error}</Notice> : null}
    <ConfirmAction visible={!!visibleConsent && state.mode === 'cloud' && (visibleConsent === 'text' || !!visibleSelection)} title={visibleConsent === 'text' ? 'Send this text to the cloud?' : 'Upload this document to the cloud?'} body={visibleConsent === 'text' ? 'The pasted source text will be sent to the configured cloud extraction service. Extracted fields and metadata remain after discard until account deletion. Verify every field before saving. Cancel to keep the text here without sending it.' : CLOUD_CAPTURE_CONSENT} action={visibleConsent === 'text' ? 'Send text for cloud processing' : 'Upload for cloud processing'} onCancel={() => { if (!busy) setConsent(null); }} onConfirm={() => { if (visibleConsent === 'file') void uploadSelected(); else if (visibleConsent === 'text') void reviewText(true); }} busy={busy} />
  </Screen>;
}
