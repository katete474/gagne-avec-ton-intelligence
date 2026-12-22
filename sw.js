const CACHE='albertka-cache-v179';
const CORE=['./','./index.html','./manifest.webmanifest','./icon-192.svg','./icon-512.svg'];
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(CORE);
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>(key.startsWith('albertka-cache-')||key.startsWith('albertka-shell-'))&&key!==CACHE).map(key=>caches.delete(key)));
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const url=new URL(request.url);
 // Les vidéos Supabase et les autres domaines ne sont jamais copiés dans le cache de l'application.
 if(url.origin!==self.location.origin)return;
 const isNavigation=request.mode==='navigate';
 const isShellAsset=url.pathname.endsWith('.html')||url.pathname.endsWith('.webmanifest')||url.pathname.endsWith('.svg');
 if(!isNavigation&&!isShellAsset)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const cacheKey=isNavigation?'./index.html':request;
  const cached=await cache.match(cacheKey);
  const network=fetch(request,{cache:'no-store'}).then(response=>{
   if(response&&response.ok)cache.put(cacheKey,response.clone()).catch(()=>{});
   return response;
  });
  if(isNavigation){
   // Version récente en priorité ; après 15 s sans réseau, afficher la copie locale.
   let timeoutId;
   const timeout=new Promise((_,reject)=>{timeoutId=setTimeout(()=>reject(new Error('network-timeout')),15000)});
   try{
    const response=await Promise.race([network,timeout]);
    clearTimeout(timeoutId);
    return response;
   }catch(error){
    clearTimeout(timeoutId);
    if(cached){network.catch(()=>{});return cached;}
    try{return await network}catch(networkError){
     return new Response('ALBERT-KA est momentanément hors connexion. Réessayez dès que le réseau revient.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    }
   }
  }
  if(cached){network.catch(()=>{});return cached;}
  try{return await network}catch(error){
   const fallback=await cache.match('./index.html');
   if(fallback)return fallback;
   return new Response('ALBERT-KA est momentanément hors connexion. Réessayez dès que le réseau revient.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  }
 })());
});
