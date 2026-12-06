// The review deployment deliberately exposes no backend API or account endpoints.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    if (url.pathname === '/healthz') return Response.json({ status: 'ok', release: 'review', cloud: false });
    if (url.pathname === '/app') return Response.redirect(`${url.origin}/app/`, 308);
    let response = await env.ASSETS.fetch(request);
    // Expo Router owns extensionless app routes; missing assets must remain 404.
    if (response.status === 404 && url.pathname.startsWith('/app/') && !url.pathname.split('/').pop().includes('.')) {
      const fallback = new URL('/app/', url);
      response = await env.ASSETS.fetch(new Request(fallback, request));
    }
    const headers = new Headers(response.headers);
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    headers.set('X-Frame-Options', 'DENY');
    headers.set('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
    headers.set('Strict-Transport-Security', 'max-age=31536000');
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    let body = response.body;
    if (headers.get('Content-Type')?.includes('text/html')) {
      const html = await response.text();
      const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(match => match[1]).filter(Boolean);
      const hashes = await Promise.all(scripts.map(async script => {
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(script)));
        return `'sha256-${btoa(String.fromCharCode(...hash))}'`;
      }));
      headers.set('Content-Security-Policy', `default-src 'self'; script-src 'self' ${hashes.join(' ')}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'`);
      headers.set('Cache-Control', 'no-cache');
      headers.delete('Content-Length');
      body = html;
    }
    return new Response(request.method === 'HEAD' ? null : body, { status: response.status, headers });
  },
};
