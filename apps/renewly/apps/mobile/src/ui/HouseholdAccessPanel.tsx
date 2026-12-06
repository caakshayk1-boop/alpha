import React, { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { type HouseholdAssignmentsResult, type HouseholdMembersResult, readHouseholdAssignments, readHouseholdMembers } from '../adapters/household';
import { Button, Card, Label, Notice } from './components';
import { HouseholdCard, HouseholdTitle } from './HouseholdDashboard';

type MembersState = { status: 'idle' | 'loading' | 'ready' | 'error' | 'unavailable'; result?: Extract<HouseholdMembersResult, { status: 'enabled' }>; message?: string };
type AssignmentsState = { status: 'idle' | 'loading' | 'ready' | 'error' | 'unavailable'; result?: Extract<HouseholdAssignmentsResult, { status: 'enabled' }>; message?: string };

function errorText(error: unknown): string { return error instanceof Error ? error.message : 'Household members could not be loaded. Try again.'; }

export function HouseholdAccessPanel({ cloudEnabled, compact = false }: { cloudEnabled: boolean; compact?: boolean }) {
  const [members, setMembers] = useState<MembersState>({ status: 'idle' });
  const [assignments, setAssignments] = useState<AssignmentsState>({ status: 'idle' });

  const load = useCallback(async () => {
    if (!cloudEnabled) {
      setMembers({ status: 'unavailable', message: 'Household members are unavailable in the local notebook.' });
      setAssignments({ status: 'unavailable', message: 'Assignments are unavailable until a server-confirmed household permission is available.' });
      return;
    }
    setMembers({ status: 'loading' });
    setAssignments({ status: 'idle' });
    try {
      const result = await readHouseholdMembers();
      if (result.status === 'unavailable') {
        setMembers({ status: 'unavailable', message: result.reason });
        setAssignments({ status: 'unavailable', message: 'Assignments are unavailable until household members are server-confirmed.' });
        return;
      }
      setMembers({ status: 'ready', result });
      setAssignments({ status: 'loading' });
      try {
        const assignmentResult = await readHouseholdAssignments(result.household.id);
        setAssignments(assignmentResult.status === 'unavailable'
          ? { status: 'unavailable', message: assignmentResult.reason }
          : { status: 'ready', result: assignmentResult });
      } catch (error) {
        setAssignments({ status: 'error', message: errorText(error).replace('members', 'assignments') });
      }
    } catch (error) {
      setMembers({ status: 'error', message: errorText(error) });
      setAssignments({ status: 'unavailable', message: 'Assignments are unavailable until household members are server-confirmed.' });
    }
  }, [cloudEnabled]);

  useEffect(() => { void load(); }, [load]);

  if (members.status === 'idle' || members.status === 'loading') {
    return <HouseholdCard tone="sky"><HouseholdTitle>Household sharing</HouseholdTitle><Label testID="household-members-loading">Loading household members…</Label><Label subdued>Checking the server permission before showing any shared records.</Label></HouseholdCard>;
  }
  if (members.status === 'error') {
    return <HouseholdCard tone="coral"><HouseholdTitle>Household members</HouseholdTitle><Notice error testID="household-members-error">{members.message}</Notice><Button title="Retry household members" variant="secondary" testID="retry-household-members" onPress={() => void load()} /></HouseholdCard>;
  }
  if (members.status === 'unavailable' || !members.result) {
    return <HouseholdCard tone="sky"><HouseholdTitle>Household sharing unavailable</HouseholdTitle><Label testID="household-members-unavailable">{members.message}</Label><Label subdued testID="household-assignments-unavailable">{assignments.message ?? 'Assignments are unavailable until the server confirms household permission.'}</Label></HouseholdCard>;
  }

  const { household, currentMember, members: roster } = members.result;
  const assignmentSummary = assignments.status === 'ready' && assignments.result ? `${assignments.result.assignments.length} assignments` : assignments.status === 'loading' ? 'Loading assignments…' : assignments.status === 'error' ? 'Assignments could not be loaded.' : assignments.status === 'unavailable' ? 'Assignments unavailable.' : 'Assignments pending.';
  return <HouseholdCard tone="mint">
    <HouseholdTitle>{household.name}</HouseholdTitle>
    <Label testID="household-sharing-enabled">Server-confirmed household access · {currentMember.role}</Label>
    {!compact && <Label subdued>{roster.filter(member => member.status === 'active').length} active members · {assignmentSummary}</Label>}
    {assignments.status === 'error' && <Notice error testID="household-assignments-error">{assignments.message}</Notice>}
    {assignments.status === 'unavailable' && <Label subdued testID="household-assignments-unavailable">{assignments.message}</Label>}
    {assignments.status === 'loading' && <Label subdued testID="household-assignments-loading">Loading assignments…</Label>}
    {assignments.status === 'ready' && assignments.result && !compact && <Card><Label large>Assignments</Label>{assignments.result.assignments.length ? assignments.result.assignments.map(assignment => <Label key={assignment.itemId}>{assignment.itemId} · {assignment.assigneeId ?? 'Unassigned'}</Label>) : <Label subdued>No assignments have been confirmed by the server.</Label>}</Card>}
    <Button title="Manage household" variant="secondary" testID="manage-household" onPress={() => router.push('/household')} />
    {assignments.status === 'error' && <Button title="Retry assignments" variant="secondary" testID="retry-household-assignments" onPress={() => void load()} />}
    <Label subdued>Private item content remains protected by server policy.</Label>
  </HouseholdCard>;
}
