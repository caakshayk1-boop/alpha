import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const sw = readFileSync(new URL('../sites/alpha/public/sw.js', import.meta.url), 'utf8');
const origin = 'https://alpha.test';
const js = () => new Response('export const value = 1', {headers:{'content-type':'text/javascript; charset=utf-8'}});
function app(responses, cached) {
  const handlers = {}, requests = [], put = [];
  const cache = {match: async () => cached, put: async (request, res) => {put.push(res);}};
  runInNewContext(sw, {
    URL, Response, self:{location: {origin}, addEventListener: (event,fn)=> { handlers[event]=fn; }},
    caches:{open:async()=>cache}, setTimeout:fn=>fn(),
    fetch:async (_,options)=>{requests.push(options?.cache);return responses.shift();}
  });
  function read(path) {
    let answer;
    handlers.fetch({request:new Request(origin+path),respondWith:p=>{answer=p;}});
    return answer;
  }
  return { requests, put, read };
}
test('Alpha recovers from a missing deployed script, stores only working JavaScript',async()=>{
  const appShell = app([new Response('missing',{status:404}),js()],new Response('<html>Error</html>',{headers:{'content-type':'text/html'}}));
  const result=await appShell.read('/_astro/PriceBasis.hash.js');
  assert.match(await result.text(), /export const/);
  assert.deepEqual(appShell.requests,['reload','reload']);
  assert.equal(appShell.put.length,1);
});
test('Alpha bounds missing-module retries and leaves prices outside the shell cache',async()=>{
  const html=()=>new Response('<html>Missing</html>', {headers:{'content-type':'text/html'}});
  const offline=app([html(),html()]);
  await offline.read('/_astro/missing.js');
  assert.equal(offline.requests.length,2);
  assert.equal(offline.put.length,0);
  const warm=app([],js());
  assert.equal((await warm.read('/_astro/compat.hash.js')).status,200);
  assert.equal(warm.read('/api/live?part=0'),undefined);
  assert.equal(warm.requests.length,0);
});
