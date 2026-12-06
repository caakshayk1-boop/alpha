import { z } from 'zod';
import { InstantSchema } from './schemas';

/** Metadata kept beside a record, never added to the domain item itself. */
export const SyncMetadataSchema = z.object({
  version: z.number().int().nonnegative(),
  updatedAt: InstantSchema,
}).strict();
export type SyncMetadata = z.infer<typeof SyncMetadataSchema>;

export const SyncOperationKindSchema = z.enum([
  'item.create', 'item.update', 'item.delete', 'item.renew', 'item.snooze', 'item.close', 'preferences.update',
]);
export type SyncOperationKind = z.infer<typeof SyncOperationKindSchema>;

export const SyncOperationSchema = z.object({
  operationId: z.string().uuid(),
  accountId: z.string().uuid(),
  kind: SyncOperationKindSchema,
  resourceId: z.string().uuid().nullable(),
  expected: SyncMetadataSchema.nullable(),
  createdAt: InstantSchema,
}).strict();
export type SyncOperation = z.infer<typeof SyncOperationSchema>;

export class SyncConflictError extends Error {
  readonly kind = 'conflict' as const;
  constructor(readonly operation: SyncOperation, readonly server: SyncMetadata | null) {
    super(`Cloud data changed before operation ${operation.operationId} was applied. Refresh and review the server version.`);
    this.name = 'SyncConflictError';
  }
}

export class UncertainWriteError extends Error {
  readonly kind = 'uncertain' as const;
  constructor(readonly operation: SyncOperation, reason = 'The server outcome could not be confirmed.') {
    super(`${reason} Operation ${operation.operationId} was not retried. Refresh before reviewing or attempting it again.`);
    this.name = 'UncertainWriteError';
  }
}

export function createSyncOperation(input: Omit<SyncOperation, 'operationId'> & { operationId: string }): SyncOperation {
  return SyncOperationSchema.parse(input);
}

export function sameSyncVersion(expected: SyncMetadata | null, actual: SyncMetadata | null): boolean {
  if (expected === null || actual === null) return expected === actual;
  return expected.version === actual.version && expected.updatedAt === actual.updatedAt;
}

/** The cache key is account-scoped so a session change cannot hydrate another account. */
export function cloudCacheKey(accountId: string): string {
  return `@renewly/cloud-cache/v1/${z.string().uuid().parse(accountId)}`;
}
