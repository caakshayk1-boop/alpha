// Node runs the production worker from a data URL. Resolve its real relative
// imports against the source file and stub only the Cloudflare runtime.
import { readFileSync } from 'node:fs';
const file = new URL('../worker.js', import.meta.url);
const source = readFileSync(file, 'utf8')
  .replace("import { DurableObject } from 'cloudflare:workers';", 'class DurableObject {}')
  .replace(/from (['"])(\.\.?\/[^'"]+)\1/g, (_, _quote, path) => "from '" + new URL(path, file).href + "'");
export const mod = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
