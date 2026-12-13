/* The three rooms and home. One job per screen; every screen belongs to one room. */
export type Room = 'home' | 'see' | 'decide' | 'prove';
export const ROOMS: { id: Room; label: string; href: string; icon: string; line: string }[] = [
  { id: 'home', label: 'Home', href: '/', icon: 'M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z', line: 'Today at a glance' },
  { id: 'see', label: 'See', href: '/see/', icon: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', line: 'What the system sees' },
  { id: 'decide', label: 'Decide', href: '/decide/', icon: 'M5 4h14M5 9h14M5 14h8M5 19h5M17 15l2 2 3-4', line: 'Your rules, checked' },
  { id: 'prove', label: 'Prove', href: '/prove/', icon: 'M5 20V10M10 20V4M15 20v-7M20 20v-4', line: 'Paper proof, kept' },
];
export const roomOf = (path: string): Room => (path.startsWith('/see') ? 'see' : path.startsWith('/decide') ? 'decide' : path.startsWith('/prove') ? 'prove' : 'home');
