const BASE=new URL('./',self.location.href);
const APP=new URL('index.html',BASE).href;
const prefix='medolog-'+encodeURIComponent(BASE.pathname)+'-';
const CACHE=prefix+'207d8826831f3e';
const assets=['manifest.json','icon-192.png','icon-512.png'].map(x=>new URL(x,BASE).href);
async function fresh(url) {
  const res=await fetch(url,{cache:'no-cache'});
  if(!res.ok || res.redirected) throw Error('Unavailable');
  if(url===APP && !(await res.clone().text()).includes('<!--medolog-end-->')) throw Error('Incomplete HTML');
  return res;
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await Promise.all([APP,...assets].map(async url=>cache.put(url,await fresh(url))));
  await self.skipWaiting();
})()));
self.addEventListener('message',e=>{
  if(e.data==='activate')e.waitUntil(self.skipWaiting());
});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  if(!await cache.match(APP))throw Error('Missing app');
  await Promise.all((await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const req=e.request, url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==BASE.origin)return;
  url.search='';url.hash='';
  const key=[BASE.href,APP].includes(url.href)?APP:url.href;
  if(key!==APP&&!assets.includes(key))return;
  const pool=caches.open(CACHE);
  const refresh=(async()=>{
    const res=await fresh(key);
    const copy=res.clone();
    try{await (await pool).put(key,copy)}catch{}
    return res;
  })();
  e.waitUntil(refresh.then(()=>{},()=>{}));
  e.respondWith((async()=>{
    const cached=await (await pool).match(key);
    return cached||await refresh.catch(()=>new Response('اتصال برقرار نیست',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}}));
  })());
});
