const version='radar-20261216-m3e-trust';
const resources=['./','./paths.mjs','./kinetics.mjs','./manifest.webmanifest','./app.mjs','./trust.mjs','./icons.mjs','./motion.mjs','./lens.mjs','./studio.css','./stack.css','./terminal.css','./prism.css','./atlas.mjs','./quant.mjs','./quant-worker.mjs','./assets/fold.svg','./assets/grain.svg','./assets/clash.woff2','./assets/satoshi.woff2','./edition.css','./research.mjs','./journal.mjs','./snapshot.mjs','./briefing.mjs','./stacks.mjs','./assets/bricolage-grotesque.woff2','./assets/instrument-sans.woff2','./feed.mjs','./desk.css','./session.mjs','./desk.mjs','./calendar.mjs','./style.css','./edition.json','./assets/it.woff2','./assets/si.woff2','./assets/jb.woff2','./assets/news.webp','./assets/radar.svg','./assets/icon-512.png','./assets/icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(resources)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('radar-')&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 let u=new URL(e.request.url)
 if(e.request.method!=='GET'||u.origin!==location.origin||!resources.includes('.'+u.pathname))return
 e.respondWith(fetch(e.request).then(res=>{if(res.ok){let copy=res.clone();caches.open(version).then(c=>c.put(e.request,copy)).catch(()=>{})}return res}).catch(()=>caches.match(e.request,{ignoreSearch:true})))
})
