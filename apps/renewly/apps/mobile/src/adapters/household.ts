import { z } from 'zod';
import {
  AssignmentSchema,
  HouseholdMemberSchema,
  HouseholdRoleSchema,
  HouseholdSchema,
  canUseSharedHouseholdUi,
  type Assignment,
  type Household,
  type HouseholdMember,
  type HouseholdRole,
} from '@renewly/domain';
import { authClient } from './auth';

const HouseholdRowSchema = z.object({ id: z.string().uuid(), name: z.string(), owner_id: z.string().uuid() }).strict();
const MemberRowSchema = z.object({ household_id: z.string().uuid(), user_id: z.string().uuid(), role: z.string(), status: z.string() }).strict();
const AssignmentRowSchema = z.object({ item_id: z.string().uuid(), assignee_id: z.string().uuid().nullable() }).strict();
const InvitationSchema = z.object({
  invitationId: z.string().uuid(), inviteeId: z.string().uuid(), role: z.enum(['adult', 'contributor', 'child']),
  expiresAt: z.string(), token: z.string().regex(/^[A-Za-z0-9_-]{43}$/), tokenVersion: z.number().int().positive(),
}).strict();

export type HouseholdUnavailable = { status: 'unavailable'; reason: string };
export type HouseholdMembersResult =
  | { status: 'enabled'; household: Household; currentMember: HouseholdMember; members: HouseholdMember[] }
  | HouseholdUnavailable;
export type HouseholdAssignmentsResult = { status: 'enabled'; assignments: Assignment[] } | HouseholdUnavailable;
export type HouseholdInvitation = z.infer<typeof InvitationSchema>;

function unavailable(reason: string): HouseholdUnavailable { return { status: 'unavailable', reason }; }
function isUnavailable(value: HouseholdUnavailable | object): value is HouseholdUnavailable {
  return 'status' in value && value.status === 'unavailable';
}

function db() {
  return authClient;
}

async function identity() {
  const client = db();
  if (!client) return { client: null, userId: null } as const;
  const result = await client.auth.getUser();
  if (result.error || !result.data.user) return { client, userId: null } as const;
  return { client, userId: result.data.user.id } as const;
}

async function activeHousehold(client: NonNullable<typeof authClient>, userId: string): Promise<{ household: Household; role: HouseholdRole } | HouseholdUnavailable> {
  const households = await client.from('households').select('id,name,owner_id').order('created_at', { ascending: true }).limit(25);
  if (households.error) throw households.error;
  const rows = z.array(HouseholdRowSchema).parse(households.data);
  for (const row of rows) {
    const roleResult = await client.rpc('household_role', { p_household: row.id });
    if (roleResult.error) throw roleResult.error;
    const role = roleResult.data === null ? null : HouseholdRoleSchema.parse(roleResult.data);
    if (role && canUseSharedHouseholdUi({ id: userId, householdId: row.id, role, status: 'active' })) {
      return { household: HouseholdSchema.parse({ id: row.id, name: row.name, ownerId: row.owner_id }), role };
    }
  }
  // A child role is deliberately indistinguishable from an unavailable shared
  // surface until field-level guardian policy exists.
  return unavailable('Household sharing is unavailable for this account until field-level guardian visibility is available.');
}

async function verifyHousehold(client: NonNullable<typeof authClient>, householdId: string): Promise<{ household: Household; role: HouseholdRole; userId: string } | HouseholdUnavailable> {
  const current = await identity();
  if (!current.client || !current.userId) return unavailable('Sign in to use household sharing.');
  if (current.client !== client) return unavailable('Your account changed. Refresh the household before retrying.');
  const households = await client.from('households').select('id,name,owner_id').eq('id', householdId).limit(1);
  if (households.error) throw households.error;
  const rows = z.array(HouseholdRowSchema).parse(households.data);
  if (rows.length !== 1) return unavailable('This household is no longer available.');
  const roleResult = await client.rpc('household_role', { p_household: householdId });
  if (roleResult.error) throw roleResult.error;
  if (roleResult.data === null) return unavailable('Your household permission is no longer active.');
  const role = HouseholdRoleSchema.parse(roleResult.data);
  if (role === 'child') return unavailable('Shared household visibility is unavailable for child accounts until field-level guardian visibility is available.');
  return { household: HouseholdSchema.parse({ id: rows[0].id, name: rows[0].name, ownerId: rows[0].owner_id }), role, userId: current.userId };
}

/** Reads the roster only after the server confirms an active non-child role. */
export async function readHouseholdMembers(): Promise<HouseholdMembersResult> {
  const current = await identity();
  if (!current.client) return unavailable('Household sharing is unavailable until cloud access is configured.');
  if (!current.userId) return unavailable('Sign in to use household sharing.');
  const selected = await activeHousehold(current.client, current.userId);
  if (isUnavailable(selected)) return selected;
  const rows = await current.client.from('household_members').select('household_id,user_id,role,status').eq('household_id', selected.household.id).order('created_at', { ascending: true });
  if (rows.error) throw rows.error;
  const members = z.array(MemberRowSchema).parse(rows.data).map(row => HouseholdMemberSchema.parse({ id: row.user_id, householdId: row.household_id, role: row.role, status: row.status }));
  const currentMember = members.find(member => member.id === current.userId && member.status === 'active');
  if (!currentMember || currentMember.role !== selected.role) return unavailable('The server could not confirm your active household membership.');
  return { status: 'enabled', household: selected.household, currentMember, members };
}

/** Reads only opaque assignment IDs; item content is still protected by RLS. */
export async function readHouseholdAssignments(householdId: string): Promise<HouseholdAssignmentsResult> {
  const current = await identity();
  if (!current.client) return unavailable('Household sharing is unavailable until cloud access is configured.');
  if (!current.userId) return unavailable('Sign in to use household sharing.');
  const verified = await verifyHousehold(current.client, householdId);
  if (isUnavailable(verified)) return verified;
  const rows = await current.client.from('responsibility_access').select('item_id,assignee_id').eq('household_id', householdId).order('item_id', { ascending: true });
  if (rows.error) throw rows.error;
  return { status: 'enabled', assignments: z.array(AssignmentRowSchema).parse(rows.data).map(row => AssignmentSchema.parse({ itemId: row.item_id, assigneeId: row.assignee_id })) };
}

async function rpc<T>(name: string, args: Record<string, unknown>, schema: z.ZodType<T>): Promise<T> {
  const client = db();
  if (!client) throw new Error('Household sharing is unavailable until cloud access is configured.');
  const result = await client.rpc(name, args);
  if (result.error) throw result.error;
  return schema.parse(result.data);
}

export function inviteHouseholdMember(householdId: string, userId: string, role: 'adult' | 'contributor' | 'child'): Promise<HouseholdInvitation> {
  return rpc('invite_household_member', { p_household: householdId, p_user: userId, p_role: role, p_expires_at: null }, InvitationSchema);
}

export function rotateHouseholdInvitation(invitationId: string): Promise<HouseholdInvitation> {
  return rpc('rotate_household_invitation', { p_invitation: invitationId, p_expires_at: null }, InvitationSchema);
}

export function acceptHouseholdInvitation(token: string): Promise<{ householdId: string; memberId: string; role: HouseholdRole }> {
  return rpc('accept_household_invitation', { p_token: token, p_confirmation: 'ACCEPT_HOUSEHOLD_INVITATION' }, z.object({ householdId: z.string().uuid(), memberId: z.string().uuid(), role: HouseholdRoleSchema }).strict());
}

export async function revokeHouseholdMember(householdId: string, userId: string, reason: string): Promise<void> {
  await rpc('revoke_household_member', { p_household: householdId, p_user: userId, p_confirmation: 'REVOKE_HOUSEHOLD_MEMBER', p_reason: reason }, z.null());
}

export async function setItemAccess(itemId: string, householdId: string, visibility: 'private' | 'selected' | 'household', selectedMemberIds: string[] = [], spaceId: string | null = null): Promise<void> {
  await rpc('set_item_access', { p_item: itemId, p_household: householdId, p_visibility: visibility, p_selected: selectedMemberIds, p_space: spaceId }, z.null());
}

export async function assignHouseholdItem(itemId: string, assigneeId: string | null): Promise<void> {
  await rpc('assign_household_item', { p_item: itemId, p_assignee: assigneeId }, z.null());
}
