const CACHE='albertka-cache-v119';;;;;
const CORE=['./','./index.html','./manifest.webmanifest','./icon-192.svg','./icon-512.svg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>(k.startsWith('albertka-cache-')||k.startsWith('albertka-shell-'))&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const q=e.request;if(q.method!=='GET')return;
 const u=new URL(q.url);if(u.origin!==location.origin)return;
 if(q.mode==='navigate'||u.pathname.endsWith('.html')||u.pathname.endsWith('.webmanifest')||u.pathname.endsWith('.svg')){
  e.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   try{
    const fresh=await fetch(q,{cache:'no-store'});
    if(fresh.ok)cache.put(q,fresh.clone());
    return fresh;
   }catch(error){
    const cached=await cache.match(q);
    return cached||cache.match('./index.html');
   }
  })());
 }
});
