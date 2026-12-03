import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const SITEMAP_ORIGINS = Object.freeze({
  alpha: 'https://alpha.askakshay.com', tripwire: 'https://tripwire.askakshay.com', rulebook: 'https://lockedfree.askakshay.com',
});

const decode = (s) => s.replace(/&(amp|lt|gt|quot|apos|#39);/g, (all, x) => ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",'#39':"'"})[x] ?? all);
const encode = (s) => s.replace(/[&<>]/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;'})[x]);
function attrs(raw) {
  return Object.fromEntries([...raw.matchAll(/(?:^|\s)([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(m => [m[1].toLowerCase(), decode(m[2] ?? m[3])]));
}
export function pageMeta(html) {
  const head = html.match(/<head[\s>][\s\S]*?<\/head>/i)?.[0] ?? '';
  const tags = [...head.matchAll(/<meta\s+([^>]+)>/gi)].map(m => attrs(m[1]));
  const fields = new Map(tags.filter(t => t.name || t.property).map(t => [(t.name ?? t.property).toLowerCase(), t.content ?? '']));
  const links = [...head.matchAll(/<link\s+([^>]+)>/gi)].map(m => attrs(m[1]));
  const canonical = links.find(l => l.rel?.toLowerCase() === 'canonical')?.href ?? null;
  const block = (value) => /(?:^|[\s,])(?:noindex|none)(?:$|[\s,])/i.test(value ?? '');
  return { title: decode(head.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? ''), canonical, fields,
    noindex: tags.some(t => ['robots','googlebot'].includes(t.name?.toLowerCase()) && block(t.content)),
    redirect: tags.some(t => t['http-equiv']?.toLowerCase() === 'refresh') };
}
export function listSitemap(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => decode(m[1].trim()));
}
export function collectIndexable(dist, origin, { skip = [] } = {}) {
  const output = [];
  const walk = (dir, prefix = '/') => {
    for (const entry of readdirSync(dir).sort()) {
      const disk = join(dir, entry);
      if (statSync(disk).isDirectory()) {
        if (!(prefix === '/' && skip.includes(entry))) walk(disk, prefix + entry + '/');
      } else if (entry === 'index.html') {
        const canonical = new URL(prefix, origin).href;
        const m = pageMeta(readFileSync(disk, 'utf8'));
        if (!m.noindex && !m.redirect && m.canonical === canonical) output.push(canonical);
      }
    }
  };
  walk(dist);
  return [...new Set(output)].sort();
}
export function writePublicSitemap(dist, origin, options = {}) {
  const urls = collectIndexable(dist, origin, options);
  writeFileSync(join(dist, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(u => '<url><loc>' + encode(u) + '</loc></url>').join('\n') + '\n</urlset>\n');
  return urls.length;
}

function pngDimensions(file) {
  if (!existsSync(file)) return null;
  const b = readFileSync(file);
  return b.length > 24 && b.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) &&
    b.toString('ascii',12,16) === 'IHDR' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null;
}

/** Build-time public SEO assertions. Private/redirect routes remain separately checked and never become sitemap entries. */
export function auditSeo(dist, origin, { protectedPaths = [], requiredPaths = [], allowEmpty = false } = {}) {
  const problems = [];
  const urls = listSitemap(readFileSync(join(dist,'sitemap.xml'),'utf8'));
  const base = new URL(origin);
  const robots = readFileSync(join(dist,'robots.txt'),'utf8');
  if (!robots.split(/\r?\n/).some(l => l.trim() === 'Sitemap: ' + new URL('/sitemap.xml', base).href)) problems.push('robots sitemap directive is missing or points elsewhere');
  if ((!allowEmpty || urls.length) && !urls.includes(base.href)) problems.push('sitemap does not include the public home');
  if (!allowEmpty || urls.length) for (const p of requiredPaths) {
    if (!urls.includes(new URL(p, base).href)) problems.push('sitemap is missing its required page: ' + p);
  }
  if (new Set(urls).size !== urls.length) problems.push('sitemap contains duplicate canonical URLs');
  const imageCache = new Map();
  for (const url of urls) {
    let u; try { u = new URL(url); } catch { problems.push('malformed sitemap URL ' + url); continue; }
    if (u.origin !== base.origin || !u.pathname.endsWith('/') || u.search || u.hash) { problems.push('invalid canonical in sitemap: ' + url); continue; }
    const disk = join(dist,decodeURIComponent(u.pathname),'index.html');
    if (!existsSync(disk)) { problems.push('sitemap URL is not a generated page: ' + url); continue; }
    const html = readFileSync(disk,'utf8'), meta = pageMeta(html), get = k => meta.fields.get(k);
    if (meta.noindex || meta.redirect || meta.canonical !== url) problems.push('not indexable at its sitemap canonical: ' + u.pathname);
    if (!meta.title || !get('description') || get('og:title') !== meta.title || get('twitter:title') !== meta.title ||
        get('og:description') !== get('description') || get('twitter:description') !== get('description') || get('og:url') !== url ||
        get('twitter:card') !== 'summary_large_image' || !get('og:site_name')) problems.push('missing or inconsistent SEO/meta on ' + u.pathname);
    if ((html.replace(/<script\b[\s\S]*?<\/script>/gi,'').match(/<h1(?:\s|>)/gi) ?? []).length !== 1) problems.push('expected exactly one H1 on ' + u.pathname);
    try {
      const image = new URL(get('og:image') ?? '');
      if (image.origin !== base.origin || image.href !== get('twitter:image') || !get('og:image:alt') ||
          get('og:image:alt') !== get('twitter:image:alt')) throw Error();
      if (!imageCache.has(image.pathname)) imageCache.set(image.pathname, pngDimensions(join(dist,decodeURIComponent(image.pathname))));
      const dimensions = imageCache.get(image.pathname);
      if (!dimensions || dimensions[0] !== Number(get('og:image:width')) || dimensions[1] !== Number(get('og:image:height'))) throw Error();
    } catch { problems.push('missing or invalid social image on ' + u.pathname); }
  }
  for (const p of protectedPaths) {
    const file = p.endsWith('/') ? join(dist,p,'index.html') : join(dist,p);
    if (!existsSync(file) || !pageMeta(readFileSync(file,'utf8')).noindex) problems.push('missing noindex on ' + p);
    if (urls.includes(new URL(p,base).href)) problems.push('non-indexable route appears in sitemap: ' + p);
  }
  if (problems.length) throw new Error('Public SEO audit failed:\n' + problems.slice(0,25).join('\n'));
  console.log('seo: ' + urls.length + ' indexable canonicals, social metadata and images verified');
  return urls.length;
}
