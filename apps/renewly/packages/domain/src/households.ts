import { z } from 'zod';
import { InstantSchema } from './schemas';

// Opaque profile/item IDs support local records as well as server UUIDs. Never
// normalize identity strings: authorization must compare the exact stored IDs.
const IdSchema = z.string().min(1).max(200).refine(value => value.trim() === value, 'Expected a nonblank identifier without surrounding whitespace');
export const HouseholdRoleSchema = z.enum(['owner', 'adult', 'contributor', 'child']);
export const HouseholdVisibilitySchema = z.enum(['private', 'selected', 'household']);
export const HouseholdMemberStatusSchema = z.enum(['invited', 'active', 'revoked']);

export const HouseholdSchema = z.object({
  id: IdSchema, name: z.string().trim().min(1).max(200), ownerId: IdSchema,
}).strict();

/** id is the person/profile ID used by ownerId, viewerId and recipient lists. */
export const HouseholdMemberSchema = z.object({
  id: IdSchema, householdId: IdSchema,
  role: HouseholdRoleSchema, status: HouseholdMemberStatusSchema,
}).strict();

/** Unbound spaces are local labels, not authorization containers. */
export const SpaceSchema = z.object({
  id: IdSchema, name: z.string().trim().min(1).max(100), householdId: IdSchema.optional(),
}).strict();

/** Responsibility and access are separate: assignment never grants visibility. */
export const AssignmentSchema = z.object({
  itemId: IdSchema, assigneeId: IdSchema.nullable(),
}).strict();

const visibilityFields = {
  itemOwnerId: IdSchema,
  itemHouseholdId: IdSchema,
  visibility: HouseholdVisibilitySchema,
  selectedMemberIds: z.array(IdSchema),
};

type VisibilityFields = {
  visibility: z.infer<typeof HouseholdVisibilitySchema>;
  selectedMemberIds: string[];
};

function validateRecipients(value: VisibilityFields, ctx: z.RefinementCtx): void {
  const recipients = value.selectedMemberIds;
  if (new Set(recipients).size !== recipients.length) {
    ctx.addIssue({ code: 'custom', path: ['selectedMemberIds'], message: 'Recipients must be unique' });
  }
  if (value.visibility === 'selected' ? recipients.length === 0 : recipients.length !== 0) {
    ctx.addIssue({ code: 'custom', path: ['selectedMemberIds'], message: 'Only selected visibility requires a nonempty recipient set' });
  }
}

/** A companion record; the legacy Item contract and storage format stay intact. */
export const ItemVisibilitySchema = z.object({
  itemId: IdSchema, ...visibilityFields,
}).strict().superRefine(validateRecipients);

export const PermissionEventActionSchema = z.enum([
  'member.invited', 'member.joined', 'member.role_changed', 'member.revoked',
  'visibility.changed', 'assignment.changed',
]);
export const PermissionEventSchema = z.object({
  id: IdSchema, householdId: IdSchema, actorId: IdSchema, targetId: IdSchema,
  action: PermissionEventActionSchema, occurredAt: InstantSchema,
}).strict();

export type Household = z.infer<typeof HouseholdSchema>;
export type HouseholdMember = z.infer<typeof HouseholdMemberSchema>;
export type HouseholdRole = z.infer<typeof HouseholdRoleSchema>;
export type HouseholdVisibility = z.infer<typeof HouseholdVisibilitySchema>;
export type HouseholdMemberStatus = z.infer<typeof HouseholdMemberStatusSchema>;
export type Space = z.infer<typeof SpaceSchema>;
export type Assignment = z.infer<typeof AssignmentSchema>;
export type ItemVisibility = z.infer<typeof ItemVisibilitySchema>;
export type PermissionEvent = z.infer<typeof PermissionEventSchema>;

/** Shared UI is disabled for pending/revoked/child accounts until guardian
 * field-level policy exists. The server remains the authority for the gate. */
export function canUseSharedHouseholdUi(input: unknown): boolean {
  const parsed = HouseholdMemberSchema.safeParse(input);
  return parsed.success && parsed.data.status === 'active' && parsed.data.role !== 'child';
}

export const ViewPermissionSchema = z.object({
  viewerId: IdSchema, ...visibilityFields, viewerMembership: HouseholdMemberSchema,
}).strict().superRefine(validateRecipients);
export type ViewPermission = z.infer<typeof ViewPermissionSchema>;

function isActiveMember(member: HouseholdMember, personId: string, householdId: string): boolean {
  return member.id === personId && member.householdId === householdId && member.status === 'active';
}

function canViewValidated(input: ViewPermission): boolean {
  if (!isActiveMember(input.viewerMembership, input.viewerId, input.itemHouseholdId)) return false;
  if (input.viewerId === input.itemOwnerId) return true;
  // Provisional restriction: whole records contain sensitive fields. Child
  // shared access stays closed until a field-level guardian policy exists.
  if (input.viewerMembership.role === 'child') return false;
  if (input.visibility === 'private') return false;
  return input.visibility === 'household' || input.selectedMemberIds.includes(input.viewerId);
}

/**
 * Membership must come from the current authoritative household snapshot.
 * Neither household ownership nor an assignment overrides private visibility.
 * Missing/malformed input, pending invitations and revoked access fail closed.
 */
export function canView(input: unknown): boolean {
  const parsed = ViewPermissionSchema.safeParse(input);
  return parsed.success && canViewValidated(parsed.data);
}

export const ManageHouseholdPermissionSchema = z.object({
  householdId: IdSchema, actorId: IdSchema, membership: HouseholdMemberSchema,
}).strict();
export type ManageHouseholdPermission = z.infer<typeof ManageHouseholdPermissionSchema>;

/** Membership, billing and household policy are owner-only operations. */
export function canManageHousehold(input: unknown): boolean {
  const parsed = ManageHouseholdPermissionSchema.safeParse(input);
  if (!parsed.success) return false;
  const { householdId, actorId, membership } = parsed.data;
  return isActiveMember(membership, actorId, householdId) && membership.role === 'owner';
}

export const AssignPermissionSchema = z.object({
  viewerId: IdSchema, ...visibilityFields, viewerMembership: HouseholdMemberSchema,
  assigneeMembership: HouseholdMemberSchema.nullable(),
}).strict().superRefine(validateRecipients);
export type AssignPermission = z.infer<typeof AssignPermissionSchema>;

/** Adults can assign only visible items to active recipients who can see them. */
export function canAssign(input: unknown): boolean {
  const parsed = AssignPermissionSchema.safeParse(input);
  if (!parsed.success) return false;
  const { assigneeMembership, ...view } = parsed.data;
  if (!canViewValidated(view)) return false;
  if (view.viewerMembership.role !== 'owner' && view.viewerMembership.role !== 'adult') return false;
  // Explicit null removes an assignment; missing membership is not unassignment.
  if (assigneeMembership === null) return true;
  return canViewValidated({ ...view, viewerId: assigneeMembership.id, viewerMembership: assigneeMembership });
}
