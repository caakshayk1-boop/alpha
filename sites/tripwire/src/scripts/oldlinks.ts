// The old Tripwire was one page with hash routes (#/signals, #/c/TCS, …). The new one has a page per job; old links land on the nearest page.
// Screens that duplicated Alpha (companies, research lenses, compare, markets, news, macro, the Lab) were retired on 2 Dec 2026; their
// links land on Today. A file, not inline: the CSP allows no inline script.
const h = location.hash;
if (h.startsWith('#/')) {
  const head = h.slice(2).split(/[/?]/)[0];
  const to: Record<string, string> = { today: '/', signals: '/book/', glass: '/record/', record: '/record/', live: '/book/', paper: '/book/', book: '/book/', edition: '/edition/', desk: '/desk/', pro: '/desk/', methodology: '/method/', info: '/method/', data: '/status/', status: '/status/', privacy: '/privacy/', terms: '/terms/', help: '/method/', gate: '/record/', sitout: '/record/#sitout', about: '/method/' };
  const dest = to[head] ?? '/';
  location.replace(dest);
}
