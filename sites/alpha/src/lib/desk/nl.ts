import type { Row } from './types.ts';
export interface Filter { label: string; test: (r: Row) => boolean; note?: string }
