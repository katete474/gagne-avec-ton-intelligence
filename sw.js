const CACHE='albertka-stream-seo-v119';
const CORE=['./','./index.html','./app.css?v=37','./app.js?v=104','./tus-local.js?v=1','./manifest.webmanifest','./liens.html','./icon-192.svg','./icon-512.svg'];
self.addEventListener('message',event=>{if(event.data&&event.data.type==='AK_SKIP_WAITING')self.skipWaiting()});
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await Promise.allSettled(CORE.map(async url=>{try{const response=await fetch(url,{cache:'reload'});if(response.ok)await cache.put(url,response)}catch(error){console.info('Ressource différée hors connexion :',url)}}));await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith('albertka-')&&k!==CACHE).map(k=>caches.delete(k)));await self.clients.claim()})()));
self.addEventListener('fetch',event=>{const req=event.request;if(req.method!=='GET')return;const url=new URL(req.url);if(url.origin!==self.location.origin)return;const nav=req.mode==='navigate';const asset=/\.(?:html|css|js|webmanifest|svg)$/.test(url.pathname);if(!nav&&!asset)return;event.respondWith((async()=>{const cache=await caches.open(CACHE);const key=nav?'./index.html':req;const cached=await cache.match(key);const network=fetch(req,{cache:'no-store'}).then(res=>{if(res.ok)cache.put(key,res.clone()).catch(()=>{});return res});if(nav){try{return await Promise.race([network,new Promise((_,reject)=>setTimeout(()=>reject(new Error('timeout')),9000))])}catch(e){if(cached){network.catch(()=>{});return cached}try{return await network}catch(_){return new Response('ALBERT-KA est momentanément hors connexion. Réessayez dès que le réseau revient.',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}})}}}if(cached){network.catch(()=>{});return cached}try{return await network}catch(e){const fallback=await cache.match('./index.html');return fallback||new Response('',{status:503})}})())});

self.addEventListener('push',event=>{
 let data={};
 try{data=event.data?event.data.json():{}}catch(_){data={body:event.data?.text?.()||''}}
 const title=String(data.title||'ALBERT-KA').slice(0,100);
 const body=String(data.body||'Nouvelle activité dans votre application.').slice(0,220);
 const target=String(data.url||'/');
 event.waitUntil(self.registration.showNotification(title,{
  body,icon:'./icon-192.svg',badge:'./icon-192.svg',
  tag:String(data.tag||'albertka-activity').slice(0,80),
  renotify:false,data:{url:target}
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const raw=String(event.notification.data?.url||'/');
 let target=new URL('/',self.location.origin).href;
 try{const parsed=new URL(raw,self.location.origin);if(parsed.origin===self.location.origin)target=parsed.href}catch(_){}
 event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async clients=>{
  for(const client of clients){if('focus' in client){await client.focus();if('navigate' in client)await client.navigate(target);return;}}
  if(self.clients.openWindow)return self.clients.openWindow(target);
 }));
});
