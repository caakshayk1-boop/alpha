const version='radar-20270102-lay1';
const resources=['./','./paths.mjs','./night.mjs','./card.mjs','./tokens.css','./assets/maskable.png','./kinetics.mjs','./manifest.webmanifest','./app.mjs','./pro-shell.mjs','./pnl.mjs','./pnl.css','./nse.mjs','./nse.css','./scope.mjs','./tick-stream.mjs','./pro.css','./pro-extra.css','./power-chart.mjs','./power-chart.css','./trust.mjs','./icons.mjs','./motion.mjs','./lens.mjs','./studio.css','./stack.css','./terminal.css','./prism.css','./atlas.mjs','./quant.mjs','./quant-worker.mjs','./assets/fold.svg','./assets/grain.svg','./assets/bricolage-grotesque.woff2','./assets/it.woff2','./edition.css','./research.mjs','./journal.mjs','./snapshot.mjs','./briefing.mjs','./stacks.mjs','./feed.mjs','./desk.css','./session.mjs','./desk.mjs','./calendar.mjs','./style.css','./askakshay.css','./key.mjs','./assets/fira-sans-latin-400-normal.woff2','./assets/fira-sans-latin-500-normal.woff2','./assets/fira-sans-latin-700-normal.woff2','./assets/fira-sans-latin-800-normal.woff2','./assets/jetbrains-mono-latin-500-normal.woff2','./edition.json','./assets/jb.woff2','./assets/news.webp','./assets/radar.svg','./assets/icon-512.png','./assets/icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(resources)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('radar-')&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url)
 if(req.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/'))return
 const known=resources.includes('.'+u.pathname)
 if(!known&&req.mode!=='navigate')return
 e.respondWith((async()=>{
  const cache=await caches.open(version)
  const key=known?u.pathname:'/'
  try{
   const response=await fetch(req)
   if(response.ok&&known){
    try{await cache.put(key,response.clone())}catch{}
   }
   if(response.status<500)return response
   return await cache.match(key)||response
  }catch{
   return await cache.match(key)||new Response('Offline. Open Radar once online to save the edition.',{status:503})
  }
 })())
})
