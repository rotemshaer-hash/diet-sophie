// עבודה בלי אינטרנט: תמיד מנסים קודם את הרשת (כדי לקבל את הגרסה העדכנית), ורק כשאין חיבור מגישים את העותק האחרון שנשמר
const C='diet-v1';
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);if(q.method!=='GET'||u.origin!==location.origin)return;
 e.respondWith(fetch(q).then(r=>{if(r.ok){const c=r.clone();caches.open(C).then(k=>k.put(u.origin+u.pathname,c)).catch(()=>{})}return r})
  .catch(()=>caches.match(u.origin+u.pathname).then(r=>r||Response.error())))});
