import { expect, it } from 'vitest';
import { cloudStatusForRead } from '../src/data/cloudStatus';

it('permits writes only after a fresh cloud read, not a cached fallback', () => {
  expect(cloudStatusForRead(false)).toBe('online');
  expect(cloudStatusForRead(true)).toBe('stale');
});
