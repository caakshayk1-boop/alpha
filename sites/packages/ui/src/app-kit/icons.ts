/* The app kit's icon paths (one stroked path each, 24px grid). Shared by the React homes (ui.tsx) and the
   Astro frame every other page wears (components/AppNav.astro, TabBar.astro), so a tab looks the same everywhere. */
export const ICONS: Record<string, string> = {
  today: 'M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z',
  markets: 'M4 19V9m5.3 10V5m5.4 14v-7M20 19V8',
  watch: 'm12 4 2.5 5.2 5.5.8-4 3.9.9 5.6L12 16.8 7.1 19.5l.9-5.6-4-3.9 5.5-.8z',
  trips: 'M13 3 5 13.5h6L10 21l9-11h-6.2z',
  rules: 'M6 4h9l3 3v13H6zM9 10h6M9 14h6M9 18h3',
  search: 'm20 20-4.3-4.3M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  out: 'M14 5h5v5M19 5l-8 8M17 14v5H5V7h5',
  play: 'M8 5.5v13l10.5-6.5z',
  grid: 'M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z',
  book: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12',
  record: 'M4 19h16M6 16l4-5 3 3 5-7',
  ledger: 'M6 4h12v16H6zM9 8h6M9 12h6M9 16h3',
  screens: 'M4 6h16M7 12h10M10 18h4',
  shield: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z',
};
