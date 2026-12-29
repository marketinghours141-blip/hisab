const C='hisab-v1',FILES=['./','index.html','config.js','shim.js','manifest.json'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)))});
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url),own=u.origin==location.origin;
 const lib=/(^www\.gstatic\.com|cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|tessdata|fonts\.g)/.test(u.hostname);
 if(e.request.method!='GET'||!(own||lib))return;
 const net=()=>fetch(e.request).then(r=>{if(r.ok||r.type=='opaque'){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r});
 e.respondWith(own?net().catch(()=>caches.match(e.request)):caches.match(e.request).then(h=>h||net()));
});
