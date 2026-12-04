import { editions } from '@rb/data.ts'; import { weeksOf } from '@rb/edition.ts';
import { create } from 'xmlbuilder2';
import { DEMO, ledger, markFn, prices } from '@rb/data.ts'; import { callModels } from '@rb/callpage.ts';

export function GET() {
  const paths = ['/', '/calls/', '/screens/', '/record/', '/models/', '/practice/', '/gate/', '/plan/', '/about/', '/method/', '/privacy/', '/terms/', '/status/'];
  for (const c of callModels(ledger(), markFn(), prices)) paths.push(`/call/${c.slug}/`);
  const root = create({ version: '1.0', encoding: 'UTF-8' }).ele('urlset', { xmlns: 'http://www.sitemaps.org/schemas/sitemap/0.9' });
  if (!DEMO) {
    for (const path of paths) root.ele('url').ele('loc').txt(new URL(path, 'https://lockedfree.askakshay.com').href);
  }
  return new Response(root.end({ prettyPrint: true }), { headers: { 'content-type': 'application/xml; charset=utf-8' } });
}
