// Static loopback serving only. Never log requests, headers, or browser sessions.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const root = resolve(process.env.MOBILE_CLOUD_BUNDLE);
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf' };
createServer(async (request, response) => {
  try {
    const path = resolve(root, `.${decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname)}`);
    if (path !== root && !path.startsWith(root + sep)) throw new Error();
    let body;
    let extension = path === root ? '.html' : extname(path);
    try { body = await readFile(path === root ? resolve(root, 'index.html') : path); }
    catch { body = await readFile(resolve(root, 'index.html')); extension = '.html'; }
    response.writeHead(200, { 'Content-Type': types[extension] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    response.end(body);
  } catch { response.writeHead(404); response.end(); }
}).listen(Number(process.env.MOBILE_CLOUD_PORT), '127.0.0.1');
