import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useStore } from '../src/data/store';
import { errorMessage } from '../src/data/items';
import {
  acceptHouseholdInvitation,
  assignHouseholdItem,
  inviteHouseholdMember,
  readHouseholdAssignments,
  readHouseholdMembers,
  revokeHouseholdMember,
  rotateHouseholdInvitation,
  setItemAccess,
  type HouseholdMembersResult,
} from '../src/adapters/household';
import { Button, Card, Chip, Field, Label, Notice, Screen, styles } from '../src/ui/components';
import { ConfirmAction } from '../src/ui/ConfirmAction';
import { HouseholdAccessPanel } from '../src/ui/HouseholdAccessPanel';

export default function Household() {
  const { state } = useStore();
  if (state.mode !== 'cloud') {
    return <Screen title="Household sharing" subtitle="Shared access is server-confirmed and separate from the local notebook."><HouseholdAccessPanel cloudEnabled={false} compact /></Screen>;
  }
  return <CloudHousehold />;
}

function CloudHousehold() {
  const [members, setMembers] = useState<Extract<HouseholdMembersResult, { status: 'enabled' }> | null>(null);
  const [membersStatus, setMembersStatus] = useState<'loading' | 'ready' | 'error' | 'unavailable'>('loading');
  const [membersMessage, setMembersMessage] = useState('');
  const [assignments, setAssignments] = useState<{ itemId: string; assigneeId: string | null }[]>([]);
  const [assignmentsStatus, setAssignmentsStatus] = useState<'idle' | 'loading' | 'ready' | 'error' | 'unavailable'>('idle');
  const [assignmentsMessage, setAssignmentsMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [inviteeId, setInviteeId] = useState('');
  const [inviteRole, setInviteRole] = useState<'adult' | 'contributor' | 'child'>('adult');
  const [invitationId, setInvitationId] = useState('');
  const [invitationToken, setInvitationToken] = useState('');
  const [acceptToken, setAcceptToken] = useState('');
  const [revokeUser, setRevokeUser] = useState<string | null>(null);
  const [itemId, setItemId] = useState('');
  const [visibility, setVisibility] = useState<'private' | 'selected' | 'household'>('household');
  const [selectedMemberIds, setSelectedMemberIds] = useState('');
  const [assigneeId, setAssigneeId] = useState('');

  async function load() {
    setMembersStatus('loading'); setAssignmentsStatus('idle'); setMembersMessage(''); setAssignmentsMessage('');
    try {
      const result = await readHouseholdMembers();
      if (result.status === 'unavailable') { setMembers(null); setMembersStatus('unavailable'); setMembersMessage(result.reason); setAssignmentsStatus('unavailable'); setAssignmentsMessage('Assignments are unavailable until household members are server-confirmed.'); return; }
      setMembers(result); setMembersStatus('ready'); setAssignmentsStatus('loading');
      try {
        const assignmentResult = await readHouseholdAssignments(result.household.id);
        if (assignmentResult.status === 'unavailable') { setAssignmentsStatus('unavailable'); setAssignmentsMessage(assignmentResult.reason); }
        else { setAssignments(assignmentResult.assignments); setAssignmentsStatus('ready'); }
      } catch (cause) {
        setAssignmentsStatus('error'); setAssignmentsMessage(errorMessage(cause).replace('members', 'assignments'));
      }
    } catch (cause) {
      setMembersStatus('error'); setMembersMessage(errorMessage(cause)); setAssignmentsStatus('unavailable'); setAssignmentsMessage('Assignments are unavailable until household members are server-confirmed.');
    }
  }
  useEffect(() => { void load(); }, []);
  async function act(operation: () => Promise<void>, success: string) { setBusy(true); setError(''); setMessage(''); try { await operation(); setMessage(success); await load(); } catch (cause) { setError(errorMessage(cause)); } finally { setBusy(false); } }

  if (membersStatus === 'loading') return <Screen title="Household sharing"><Notice testID="household-members-loading">Loading household members…</Notice><Label subdued>Checking the server permission before showing any shared records.</Label></Screen>;
  if (membersStatus === 'error') return <Screen title="Household sharing"><Notice error testID="household-members-error">{membersMessage}</Notice><Button title="Retry household members" testID="retry-household-members" onPress={() => void load()} /></Screen>;
  if (membersStatus === 'unavailable' || !members) return <Screen title="Household sharing"><Notice testID="household-members-unavailable">{membersMessage || 'Household members are unavailable.'}</Notice><Notice testID="household-assignments-unavailable">{assignmentsMessage || 'Assignments are unavailable until the server confirms household permission.'}</Notice></Screen>;

  const canManage = members.currentMember.role === 'owner';
  return <Screen title={members.household.name} subtitle="Every change below is an explicit server RPC; nothing is written while you browse.">
    <Notice testID="household-sharing-enabled">Server-confirmed household access · {members.currentMember.role}</Notice>
    <Card><Label large>Members</Label>{members.members.map(member => <View key={member.id} style={styles.row}><Label>{member.id} · {member.role} · {member.status}</Label>{canManage && member.id !== members.currentMember.id && member.status !== 'revoked' && <Button title="Revoke" variant="danger" disabled={busy} onPress={() => setRevokeUser(member.id)} />}</View>)}</Card>

    {canManage && <Card><Label large>Invite a member</Label><Field label="Invitee user ID" value={inviteeId} onChangeText={setInviteeId} placeholder="UUID from the account to invite" /><Label subdued>Role</Label><View style={styles.row}>{(['adult', 'contributor', 'child'] as const).map(role => <Chip key={role} title={role} selected={inviteRole === role} onPress={() => setInviteRole(role)} />)}</View><Button title="Send invitation" disabled={busy || !inviteeId.trim()} onPress={() => act(async () => { const result = await inviteHouseholdMember(members.household.id, inviteeId.trim(), inviteRole); setInvitationId(result.invitationId); setInvitationToken(result.token); }, 'Invitation created by the server. Copy the token to the intended recipient; it is not stored in the client.')} />{invitationToken ? <Notice testID="invitation-token">Invitation token: {invitationToken}</Notice> : null}<Field label="Invitation ID to rotate" value={invitationId} onChangeText={setInvitationId} /><Button title="Rotate invitation" variant="secondary" disabled={busy || !invitationId.trim()} onPress={() => act(async () => { const result = await rotateHouseholdInvitation(invitationId.trim()); setInvitationToken(result.token); }, 'Invitation rotated by the server. The previous token is no longer valid.')} /></Card>}

    <Card><Label large>Accept an invitation</Label><Field label="Invitation token" value={acceptToken} onChangeText={setAcceptToken} secureTextEntry /><Button title="Accept invitation" disabled={busy || acceptToken.trim().length !== 43} onPress={() => act(async () => { await acceptHouseholdInvitation(acceptToken.trim()); setAcceptToken(''); }, 'Invitation accepted by the server.')} /></Card>

    <Card><Label large>Assignments</Label>{assignmentsStatus === 'loading' && <Label testID="household-assignments-loading">Loading assignments…</Label>}{assignmentsStatus === 'error' && <Notice error testID="household-assignments-error">{assignmentsMessage}</Notice>}{assignmentsStatus === 'unavailable' && <Notice testID="household-assignments-unavailable">{assignmentsMessage}</Notice>}{assignmentsStatus === 'ready' && (assignments.length ? assignments.map(assignment => <Label key={assignment.itemId}>{assignment.itemId} · {assignment.assigneeId ?? 'Unassigned'}</Label>) : <Label subdued>No assignments have been confirmed by the server.</Label>)}
      {canManage && <><Label large>Share one of your cloud items</Label><Field label="Item ID" value={itemId} onChangeText={setItemId} placeholder="UUID from your cloud notebook" /><View style={styles.row}>{(['private', 'selected', 'household'] as const).map(value => <Chip key={value} title={value} selected={visibility === value} onPress={() => setVisibility(value)} />)}</View>{visibility === 'selected' && <Field label="Selected member IDs" value={selectedMemberIds} onChangeText={setSelectedMemberIds} placeholder="Comma-separated active member UUIDs" />}<Button title="Save visibility" disabled={busy || !itemId.trim() || (visibility === 'selected' && !selectedMemberIds.trim())} onPress={() => act(() => setItemAccess(itemId.trim(), members.household.id, visibility, visibility === 'selected' ? selectedMemberIds.split(',').map(value => value.trim()).filter(Boolean) : []), 'Visibility confirmed by the server.')} /><Field label="Assignee user ID (blank clears)" value={assigneeId} onChangeText={setAssigneeId} placeholder="Active visible member UUID" /><Button title="Save assignment" variant="secondary" disabled={busy || !itemId.trim()} onPress={() => act(() => assignHouseholdItem(itemId.trim(), assigneeId.trim() || null), 'Assignment confirmed by the server.')} /></>}
    </Card>
    {message ? <Notice>{message}</Notice> : null}{error ? <Notice error>{error}</Notice> : null}
    <ConfirmAction visible={revokeUser !== null} title="Revoke this member?" body="The server will revoke shared access and record an audit event. This cannot be undone from this screen." action="Revoke member" busy={busy} onCancel={() => setRevokeUser(null)} onConfirm={() => { const user = revokeUser; setRevokeUser(null); if (user) void act(() => revokeHouseholdMember(members.household.id, user, 'Revoked by household owner'), 'Member revoked by the server.'); }} />
    <Button title="Refresh household" variant="secondary" disabled={busy} onPress={() => void load()} />
    <Label subdued>Assignments never grant visibility. Child members cannot view shared item fields until guardian field policy is available.</Label>
  </Screen>;
}
