// Follow only local production assets, never URLs or arbitrary paths from page data.
export async function checkScreenAssets(pages, get) {
  const queue = [], seen = new Set(), errors = [];
  function collect(source, relative) {
    for (const [, prefix, file] of source.matchAll(/["'`](\/_astro\/|\.\/)([\w.-]+\.(?:m?js|css))["'`]/g)) {
      if (!relative && prefix === './') continue;
      const path = '/_astro/' + file;
      if (!seen.has(path)) { seen.add(path); queue.push(path); }
    }
  }
  for (const [path, html] of pages) {
    if (!/component-url=["']\/_astro\/[^"']+\.js["']/.test(html)) errors.push(path + ' missing interactive modules');
    collect(html, false);
  }
  while (queue.length) {
    await Promise.all(queue.splice(0, 6).map(async path => {
      try {
        const { r, text } = await get(path);
        const css = path.endsWith('.css');
        const type = r.headers.get('content-type')?.split(';')[0].trim().toLowerCase() || '';
        if (r.status !== 200 || !text.trim() || /^\s*</.test(text) || !(css ? type === 'text/css' : /^(?:text|application)\/(?:java|ecma)script$/.test(type))) {
          errors.push(path + ' HTTP ' + r.status + ' ' + type);
        } else if (!css) collect(text, true);
      } catch (e) { errors.push(path + ' ' + e.message); }
    }));
  }
  return { count: seen.size, errors };
}
