import { describe, expect, it } from 'vitest';
import { cloudCacheKey, createSyncOperation, sameSyncVersion, SyncConflictError, UncertainWriteError } from '../src/sync';

const accountId = '11111111-1111-4111-8111-111111111111';
const operation = createSyncOperation({
  operationId: '22222222-2222-4222-8222-222222222222', accountId, kind: 'item.update',
  resourceId: '33333333-3333-4333-8333-333333333333', expected: { version: 4, updatedAt: '2026-10-06T10:00:00Z' }, createdAt: '2026-10-06T10:01:00Z',
});

describe('sync foundation', () => {
  it('keeps a stable explicit operation identity', () => {
    expect(operation.operationId).toBe('22222222-2222-4222-8222-222222222222');
    expect(createSyncOperation(operation)).toEqual(operation);
  });

  it('isolates cache keys by account', () => {
    const other = '44444444-4444-4444-8444-444444444444';
    expect(cloudCacheKey(accountId)).not.toBe(cloudCacheKey(other));
    expect(cloudCacheKey(accountId)).toContain(accountId);
  });

  it('detects version and updated-at conflicts together', () => {
    expect(sameSyncVersion(operation.expected, { version: 4, updatedAt: '2026-10-06T10:00:00Z' })).toBe(true);
    expect(sameSyncVersion(operation.expected, { version: 5, updatedAt: '2026-10-06T10:00:00Z' })).toBe(false);
    expect(sameSyncVersion(operation.expected, { version: 4, updatedAt: '2026-10-06T10:02:00Z' })).toBe(false);
    expect(new SyncConflictError(operation, { version: 5, updatedAt: '2026-10-06T10:02:00Z' }).kind).toBe('conflict');
  });

  it('marks transport uncertainty without making retry implicit', () => {
    const error = new UncertainWriteError(operation, 'Readback failed.');
    expect(error.kind).toBe('uncertain');
    expect(error.message).toContain(operation.operationId);
    expect(error.message).toContain('not retried');
  });
});
