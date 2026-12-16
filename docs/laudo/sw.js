// Guarda o app para abrir sem sinal: rede primeiro, cache se a rede falhar. Só GET da mesma origem.
const C='laudo-v6';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(['./','manifest.json','jspdf.umd.min.js'])).catch(()=>{}));});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||u.pathname.includes('/gh/')) return;
  e.respondWith(fetch(r,{cache:'no-cache'}).then(x=>{if(x.ok){const k=x.clone();caches.open(C).then(c=>c.put(r,k));}return x;}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('./'))));
});
