const C='hisab-v1',FILES=['./','index.html','config.js','shim.js','manifest.json'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)))});
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{
 // a slip shared from WhatsApp: keep it on the phone, then open the app
 if(e.request.method=='POST'&&new URL(e.request.url).pathname.endsWith('/share')){
  e.respondWith((async()=>{try{const f=await e.request.formData(),c=await caches.open('hisab-share');let n=0;for(const file of f.getAll('slip'))await c.put('shared-'+Date.now()+'-'+n++,new Response(file,{headers:{'content-type':file.type}}))}catch(x){}return Response.redirect('./',303)})());
  return;
 }
 const u=new URL(e.request.url),own=u.origin==location.origin;
 const lib=/(^www\.gstatic\.com|cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|tessdata|fonts\.g)/.test(u.hostname);
 if(e.request.method!='GET'||!(own||lib))return;
 const net=()=>fetch(e.request,own?{cache:'no-cache'}:{}).then(r=>{if(r.ok||r.type=='opaque'){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r});
 if(own){const fresh=net();e.waitUntil(fresh.catch(()=>{}));e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(h=>h||fresh));return}
 e.respondWith(caches.match(e.request).then(h=>h||net()));
});
