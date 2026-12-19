/** Types for pro-shell.mjs, the askakshay Pro shell shared by Radar, Tripwire, Rulebook and Alpha. */
export interface ProShellOptions { tabs?: string; active?: string; main?: string; cards?: string; figures?: string; watch?: Node; scroller?: string | null; page?: () => string | null | undefined; haptics?: boolean; theme?: boolean }
export function proShell(options?: ProShellOptions): { refresh(): void; placePill(): void };
export function parseFigure(text: string): { prefix: string; sign: string; value: number; dp: number; suffix: string; indian: boolean; grouped: boolean } | null;
export function drawFigure(p: NonNullable<ReturnType<typeof parseFigure>>, v: number): string;
export function lastVisit<T extends object>(key: string): { before: (T & { at?: number }) | null; note(now: T): void };
export function themeNow(): 'dark' | 'light';
