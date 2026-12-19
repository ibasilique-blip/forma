'use strict';
const ROOT = self.registration.scope;
const PREFIX = 'forma-coach:' + ROOT + ':';
const VERSION = '2026-12-19.1';
const CACHE = PREFIX + VERSION;
const files = ['index.html','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'];
const urls = files.map(name => new URL(name, ROOT).href);
const index = urls[0];
async function installApp(){
 const cache = await caches.open(CACHE);
 await cache.addAll(urls.map(url => new Request(url, {cache:'reload', credentials:'same-origin'})));
}
self.addEventListener('install', event => event.waitUntil((async()=>{
 await installApp();
 await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async()=>{
 const names = await caches.keys();
 await Promise.all(names.filter(name => name.startsWith(PREFIX) && name !== CACHE).map(name => caches.delete(name)));
 await self.clients.claim();
})()));

async function serve(url) {
 const cache = await caches.open(CACHE);
 const hit = await cache.match(url);
 if (hit) return hit;
 const response = await fetch(new Request(url,{cache:'reload'}));
 if(response.ok && !response.redirected){
  try{await cache.put(url,response.clone())}catch{}
 }
 return response;
}
self.addEventListener('fetch', event => {
 if(event.request.method !== 'GET') return;
 const url = new URL(event.request.url);
 url.search = '';url.hash = '';
 const asset = url.href === ROOT ? index : url.href;
 if(urls.includes(asset)) event.respondWith(serve(asset));
});
async function complete(){
 const cache = await caches.open(CACHE);
 const entries=await Promise.all(urls.map(url=>cache.match(url)));
 return entries.every(res=>res && res.ok && !res.redirected);
}
let repairing;
self.addEventListener('message',event=>{
 if(event.data!=='FORMA_CHECK' || !event.ports[0]) return;
 event.waitUntil((async()=>{
  let ready=false;
  try {
   if(!await complete()){
    if(!repairing) repairing=installApp().finally(()=>{repairing=null});
    await repairing;
   }
   ready=await complete();
  }catch{}
  event.ports[0].postMessage({ready,version:VERSION});
 })());
});
