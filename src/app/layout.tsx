import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Mono, IBM_Plex_Sans, IBM_Plex_Sans_Condensed } from 'next/font/google';
import Shell from '@/components/Shell';
import { PREFS_SCRIPT } from '@/lib/prefs';
import './globals.css';
import './tokens-oklch.css';      // the same tokens authored in OKLCH (scripts/oklch.mjs), where supported
import './premium.css';           // design system v4: tokens and type
import './revamp.css';            // 28 Nov 2026 Bento revamp (tiles, the family frame)
import './frontpage.css';         // 28 Nov 2026 the daily paper: Alpha's own broadsheet grid
import './design.css';            // 30 Nov 2026 design law v5 (docs/alpha/DESIGN.md): one tab, one segmented control, type roles
import './terminal.css';          // 30 Nov 2026 Pro Terminal (docs/family/DESIGN.md, configs/terminal.json): the family's dark system
import './alpha7.css';            // 1 Dec 2026 Alpha 7: the market field, the three desks, the motion layer
import './alpha8.css';            // 1 Dec 2026 Alpha 8: the approved family blueprint (Today's cover, chapters, desk tiles); the last layer

const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-mono', display: 'swap' });   // figures (Alpha 7, docs/family/NEW-SITES.md)
const ui = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-ui', display: 'swap' });   // words
const display = IBM_Plex_Sans_Condensed({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-display', display: 'swap' });   // the cover's headlines (Alpha 7.1)

import { companiesPhrase } from '@/lib/universe';

export const metadata: Metadata = {
  metadataBase: new URL('https://alpha.askakshay.com'),
  title: { default: 'alpha — Indian equity research desk', template: '%s · alpha' },
  description: `One screen for Indian markets: a live board, ${companiesPhrase()} screened on quality, growth and value, weekly company studies, IPOs, funds and the news that touches them.`,
  openGraph: { title: 'alpha — Indian equity research desk', description: `Live board, a screen of ${companiesPhrase()}, weekly studies, IPOs and funds. Working shown.`, url: 'https://alpha.askakshay.com', type: 'website', siteName: 'alpha', images: [{ url: '/og/alpha.png', width: 1200, height: 630, alt: 'alpha: Indian equity research, with the working shown' }] },
  twitter: { card: 'summary_large_image', images: ['/og/alpha.png'] },
  alternates: { canonical: './' },
  manifest: '/manifest.webmanifest',
  icons: { icon: [{ url: '/icons/favicon-32.png?v=2', sizes: '32x32' }, { url: '/icons/icon-192.png?v=2', sizes: '192x192' }], apple: '/icons/apple-touch-icon.png?v=2' },
  appleWebApp: { capable: true, title: 'alpha', statusBarStyle: 'black-translucent' },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { themeColor: '#f6f5f1', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

// Start the first data a page waits on while its JavaScript is still downloading, and let lib/data.ts pick up the same
// requests (window.__alphaPre) instead of fetching again. Today: the summary and the Barometer. A company page: its live slice
// and the default 1-year chart, under the exact URLs the page itself requests ("_" in the address is "&" in the symbol).
const prefetchScript = `try{var L=location.pathname,u=[];if(L==='/')u=['/api/summary','/data/barometer.json'];else{var m=/^\\/company\\/([A-Za-z0-9_-]{1,20})\\/$/.exec(L);if(m){var s=encodeURIComponent(m[1].toUpperCase().replace(/_/g,'&'));u=['/c/'+s+'.json','/api/chart?s='+s+'&r=1y']}}if(u.length){var p=window.__alphaPre={};u.forEach(function(x){p[x]=fetch(x,{cache:'no-cache'}).then(function(r){if(!r.ok)throw new Error(x+' answered '+r.status);return r.json()});p[x].catch(function(){})})}}catch(e){}`;

// Runs before first paint so there is no flash of the wrong theme, accent, motion, market colours or density (lib/prefs.ts).

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" data-theme="light" data-accent="lime" data-motion="system" className={`${mono.variable} ${ui.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFS_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: prefetchScript }} />
      </head>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
