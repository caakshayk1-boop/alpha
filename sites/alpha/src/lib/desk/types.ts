/** The screen row as the Desk's ported logic reads it (the old Alpha's Row): every field optional and nullable. */
import type { ScreenRow } from '@askakshay/data';
export type Row = ScreenRow & { name: string; ind?: string | null };
