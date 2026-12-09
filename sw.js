/* Service Worker: App-Hülle + Modell cachen, offline nutzbar. */
var V='bewegung-v21';
var CORE=['./','index.html','figur.js','muskel.js','muskel-hocke.html','muskeln/muskeln.json','muskeln/muskeln.bin','model/man.gltf','model/man.bin','model/skin.jpg','model/normal.jpg','model/eye.jpg','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png',
 'mp/vision_bundle.mjs','mp/wasm/vision_wasm_internal.js','mp/wasm/vision_wasm_internal.wasm',
 'mp/wasm/vision_wasm_nosimd_internal.js','mp/wasm/vision_wasm_nosimd_internal.wasm','mp/pose_landmarker_full.task','mp/hand_landmarker.task'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(V).then(function(c){return c.addAll(CORE)}).then(function(){return self.skipWaiting()}))});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==V}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET')return;
  var u=new URL(e.request.url);if(u.origin!==location.origin)return;
  var isPage=e.request.mode==='navigate'||u.pathname.endsWith('/index.html')||u.pathname.endsWith('/figur.js')||u.pathname.endsWith('/muskel.js');
  if(isPage){ /* Netz zuerst, damit Updates ankommen; sonst Cache */
    e.respondWith(fetch(e.request).then(function(r){var c=r.clone();caches.open(V).then(function(x){x.put(e.request,c)});return r}).catch(function(){return caches.match(e.request).then(function(r){return r||caches.match('index.html')})}));return}
  e.respondWith(caches.match(e.request).then(function(r){return r||fetch(e.request).then(function(n){var c=n.clone();caches.open(V).then(function(x){x.put(e.request,c)});return n})}))});
