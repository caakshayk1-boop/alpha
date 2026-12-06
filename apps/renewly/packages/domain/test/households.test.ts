import { describe, expect, it } from 'vitest';
import {
  AssignmentSchema,
  HouseholdSchema,
  HouseholdMemberSchema,
  HouseholdRoleSchema,
  HouseholdVisibilitySchema,
  ItemVisibilitySchema,
  PermissionEventSchema,
  SpaceSchema,
  canAssign,
  canManageHousehold,
  canUseSharedHouseholdUi,
  canView,
} from '../src';

const member = (id = 'member', role = 'adult', status = 'active', householdId = 'household-1') => ({
  id, role, status, householdId,
});
const access = (viewerId = 'member') => ({
  viewerId, itemOwnerId: 'owner', itemHouseholdId: 'household-1',
  visibility: 'household', selectedMemberIds: [], viewerMembership: member(viewerId),
});

describe('household value schemas', () => {
  it.each(['owner', 'adult', 'contributor', 'child'] as const)('accepts the %s role', role => {
    expect(HouseholdRoleSchema.parse(role)).toBe(role);
  });

  it('rejects roles outside the household role model', () => {
    expect(HouseholdRoleSchema.safeParse('admin').success).toBe(false);
  });

  it.each(['private', 'selected', 'household'] as const)('accepts %s visibility', visibility => {
    expect(HouseholdVisibilitySchema.parse(visibility)).toBe(visibility);
  });

  it('rejects undeclared visibility values', () => {
    expect(HouseholdVisibilitySchema.safeParse('public').success).toBe(false);
  });

  it('validates an assignment independently from visibility', () => {
    expect(AssignmentSchema.safeParse({
      itemId: 'item-1',
      assigneeId: 'member-1',
    }).success).toBe(true);
    expect(AssignmentSchema.safeParse({
      itemId: 'item-1',
      assigneeId: null,
    }).success).toBe(true);
  });

  it('validates spaces and permission history entries', () => {
    expect(SpaceSchema.safeParse({ id: 'space-1', name: 'Home' }).success).toBe(true);
    expect(PermissionEventSchema.safeParse({
      id: 'event-1',
      householdId: 'household-1',
      actorId: 'owner',
      targetId: 'member-1',
      action: 'member.invited',
      occurredAt: '2026-10-05T00:00:00Z',
    }).success).toBe(true);
  });
});

describe('household visibility permissions', () => {
  it('opens shared UI only for an active non-child membership', () => {
    expect(canUseSharedHouseholdUi(member('owner', 'owner'))).toBe(true);
    expect(canUseSharedHouseholdUi(member('member', 'adult', 'invited'))).toBe(false);
    expect(canUseSharedHouseholdUi(member('child', 'child'))).toBe(false);
    expect(canUseSharedHouseholdUi(undefined)).toBe(false);
  });

  it('keeps private adult items private from the household owner', () => {
    expect(canView({
      ...access('owner'), viewerMembership: member('owner', 'owner'),
      viewerId: 'owner',
      itemOwnerId: 'member',
      visibility: 'private',
      selectedMemberIds: [],
    })).toBe(false);
  });

  it('allows an item owner to view their private item', () => {
    expect(canView({
      ...access(),
      viewerId: 'member',
      itemOwnerId: 'member',
      visibility: 'private',
      selectedMemberIds: [],
    })).toBe(true);
  });

  it('allows a selected member to view a selected item', () => {
    expect(canView({
      ...access(),
      viewerId: 'member',
      itemOwnerId: 'owner',
      visibility: 'selected',
      selectedMemberIds: ['member'],
    })).toBe(true);
  });

  it('does not allow an unselected member to view a selected item', () => {
    expect(canView({
      ...access('other'),
      viewerId: 'other',
      itemOwnerId: 'owner',
      visibility: 'selected',
      selectedMemberIds: ['member'],
    })).toBe(false);
  });

  it('requires active household membership for household visibility', () => {
    expect(canView({
      ...access(),
      viewerId: 'member',
      itemOwnerId: 'owner',
      visibility: 'household',
      selectedMemberIds: [],
    })).toBe(true);
    expect(canView({
      ...access('outsider'), viewerMembership: undefined,
      viewerId: 'outsider',
      itemOwnerId: 'owner',
      visibility: 'household',
      selectedMemberIds: [],
    })).toBe(false);
  });

  it('fails closed when household membership is not supplied', () => {
    expect(canView({
      viewerId: 'member',
      itemOwnerId: 'owner',
      visibility: 'household',
      selectedMemberIds: [],
    })).toBe(false);
  });
});

describe('validated household contracts', () => {
  it('validates households and membership records', () => {
    expect(HouseholdSchema.safeParse({ id: 'household-1', name: 'Our home', ownerId: 'owner' }).success).toBe(true);
    expect(HouseholdMemberSchema.safeParse(member()).success).toBe(true);
    expect(HouseholdMemberSchema.safeParse(member('member', 'admin')).success).toBe(false);
    expect(HouseholdMemberSchema.safeParse(member('member', 'adult', 'unknown')).success).toBe(false);
    expect(HouseholdSchema.safeParse({ id: '', name: ' ', ownerId: 'owner' }).success).toBe(false);
  });

  it.each([
    { itemId: '', assigneeId: 'member' },
    { itemId: 'item', assigneeId: '' },
    { itemId: 'item', assigneeId: 42 },
    { itemId: 'item' },
    { itemId: 'item', assigneeId: 'member', visibility: 'household' },
  ])('rejects invalid assignment %j', value => {
    expect(AssignmentSchema.safeParse(value).success).toBe(false);
  });

  it('rejects empty spaces, malformed event instants, and unknown event actions', () => {
    expect(SpaceSchema.safeParse({ id: 'space', name: ' ' }).success).toBe(false);
    const event = { id: 'event', householdId: 'household-1', actorId: 'owner', targetId: 'member', action: 'member.invited', occurredAt: '2026-10-05' };
    expect(PermissionEventSchema.safeParse(event).success).toBe(false);
    expect(PermissionEventSchema.safeParse({ ...event, action: 'anything', occurredAt: '2026-10-05T00:00:00Z' }).success).toBe(false);
  });

  it('requires explicit unique recipients only for selected visibility', () => {
    const value = { itemId: 'item', itemOwnerId: 'owner', itemHouseholdId: 'household-1', visibility: 'selected', selectedMemberIds: ['member'] };
    expect(ItemVisibilitySchema.safeParse(value).success).toBe(true);
    expect(ItemVisibilitySchema.safeParse({ ...value, selectedMemberIds: [] }).success).toBe(false);
    expect(ItemVisibilitySchema.safeParse({ ...value, selectedMemberIds: ['member', 'member'] }).success).toBe(false);
    expect(ItemVisibilitySchema.safeParse({ ...value, visibility: 'private' }).success).toBe(false);
  });
});

describe('membership-bound authorization', () => {
  it.each(['private', 'selected', 'household'])('lets an active item owner view %s visibility', visibility => {
    expect(canView({ ...access('owner'), visibility, selectedMemberIds: visibility === 'selected' ? ['member'] : [] })).toBe(true);
  });

  it.each(['selected', 'household'])('denies %s access with missing, revoked, invited, mismatched, or malformed membership', visibility => {
    const request = { ...access(), visibility, selectedMemberIds: visibility === 'selected' ? ['member'] : [] };
    for (const viewerMembership of [undefined, null, member('member', 'adult', 'revoked'), member('member', 'adult', 'invited'), member('member', 'adult', 'active', 'other-household'), member('other'), member('member', 'admin')]) {
      expect(canView({ ...request, viewerMembership })).toBe(false);
    }
    expect(canView({ ...request, itemHouseholdId: 'other-household' })).toBe(false);
    expect(canView({ ...request, itemHouseholdId: undefined })).toBe(false);
    expect(canView({ ...request, viewerMembership: undefined, householdMemberIds: ['member'] })).toBe(false);
  });

  it('does not bypass revocation or missing membership for the item owner', () => {
    expect(canView({ ...access(), itemOwnerId: 'member', visibility: 'private', viewerMembership: member('member', 'adult', 'revoked') })).toBe(false);
    expect(canView({ ...access(), itemOwnerId: 'member', visibility: 'private', viewerMembership: undefined })).toBe(false);
  });

  it('fails closed for malformed visibility and identifiers', () => {
    expect(canView({ ...access(), visibility: 'public' })).toBe(false);
    expect(canView({ ...access(), viewerId: '' })).toBe(false);
    expect(canView(null)).toBe(false);
  });

  it.each(['selected', 'household'])('denies child access to adult-owned %s records pending guardian field policy', visibility => {
    expect(canView({
      ...access('child'), visibility, viewerMembership: member('child', 'child'),
      selectedMemberIds: visibility === 'selected' ? ['child'] : [],
    })).toBe(false);
  });

  it('still lets an active child view their own private record', () => {
    const request = {
      ...access('child'), itemOwnerId: 'child', visibility: 'private',
      viewerMembership: member('child', 'child'),
    };
    expect(canView(request)).toBe(true);
    expect(canView({ ...request, viewerMembership: member('child', 'child', 'revoked') })).toBe(false);
  });

  it.each(['selected', 'household'])('denies assignment of an adult-owned %s record to a child', visibility => {
    expect(canAssign({
      ...access(), visibility, assigneeMembership: member('child', 'child'),
      selectedMemberIds: visibility === 'selected' ? ['member', 'child'] : [],
    })).toBe(false);
  });

  it('only lets the active same-household owner manage household policy', () => {
    const request = { householdId: 'household-1', actorId: 'owner', membership: member('owner', 'owner') };
    expect(canManageHousehold(request)).toBe(true);
    for (const membership of [undefined, member('owner', 'adult'), member('owner', 'contributor'), member('owner', 'child'), member('owner', 'owner', 'revoked'), member('owner', 'owner', 'active', 'other')]) {
      expect(canManageHousehold({ ...request, membership })).toBe(false);
    }
  });

  it('allows adults to assign visible items to active members who can see them', () => {
    expect(canAssign({ ...access(), assigneeMembership: member('other') })).toBe(true);
    expect(canAssign({ ...access(), assigneeMembership: null })).toBe(true);
    expect(canAssign({ ...access(), viewerMembership: member('member', 'contributor'), assigneeMembership: member('other') })).toBe(false);
    expect(canAssign({ ...access(), viewerMembership: member('member', 'child'), assigneeMembership: member('other') })).toBe(false);
  });

  it('assignment never grants visibility or accepts revoked/cross-household assignees', () => {
    for (const assigneeMembership of [undefined, member('other', 'adult', 'revoked'), member('other', 'adult', 'active', 'other-household')]) {
      expect(canAssign({ ...access(), assigneeMembership })).toBe(false);
    }
    expect(canAssign({ ...access(), visibility: 'selected', selectedMemberIds: ['member'], assigneeMembership: member('other') })).toBe(false);
    expect(canAssign({ ...access(), itemOwnerId: 'member', visibility: 'private', assigneeMembership: member('other') })).toBe(false);
    expect(canAssign({ ...access(), visibility: 'private', assigneeMembership: null })).toBe(false);
  });
});
