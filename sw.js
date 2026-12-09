/* ЛЕКС: офлайн-кэш. Меняй VERSION при обновлении файлов. */
const VERSION='lex-1.6.0';
const CORE=['./','./index.html','./style.css','./app.js','./data.js','./manifest.json','./assets/icons/icon-192.png','./assets/icons/icon-512.png','./assets/gai_s.webp','./assets/vp_s.webp'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==VERSION).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||r.headers.has('range'))return;
  e.respondWith((async()=>{
    const c=await caches.open(VERSION);
    const hit=await c.match(r,{ignoreSearch:r.mode==='navigate'});
    /* картинки и иконки: кэш → сеть (меняются редко) */
    if(hit&&u.pathname.includes('/assets/'))return hit;
    /* остальное: отдаём из кэша сразу, в фоне обновляем (свежая версия — при следующем запуске) */
    const net=fetch(r).then(res=>{if(res.ok&&res.type==='basic')c.put(r,res.clone());return res}).catch(()=>null);
    if(hit){e.waitUntil(net);return hit}
    const res=await net;if(res)return res;
    return r.mode==='navigate'?(await c.match('./index.html')||Response.error()):Response.error();
  })());
});
