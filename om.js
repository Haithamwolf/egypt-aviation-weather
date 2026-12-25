// Free weather service (Open-Meteo) limits requests. Reuse answers for 30 minutes; when refused, wait and retry, or show a saved copy.
(()=>{
const real=window.fetch.bind(window),FRESH=30*60e3,STALE=3*3600e3;let bar;
const say=t=>{if(!bar){bar=document.createElement('div');bar.style.cssText='position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;background:#ffd34d;color:#000;border-radius:8px;padding:8px;text-align:center;font-size:14px';document.body.append(bar)}bar.textContent=t;bar.hidden=!t};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
window.fetch=async(u,o)=>{
 const url=String(u.url||u);if(!/\/\/(api|air-quality-api)\.open-meteo\.com\//.test(url))return real(u,o);
 const ttl=url.includes('/v1/elevation')?30*24*3600e3:FRESH,box=await window.caches?.open('om').catch(()=>null),
  old=await box?.match(url),age=old?Date.now()-old.headers.get('x-at'):Infinity;
 if(age<ttl)return old;
 let r=await real(u,o);
 if(r.status===429){const why=await r.clone().text().catch(()=>'');
  if(!/hourly|daily|monthly/i.test(why)){say('Weather service busy, trying again in one minute… / خدمة الطقس مشغولة، إعادة المحاولة بعد دقيقة');await pause(62e3);r=await real(u,{...o,signal:undefined});say('')}
  if(r.status===429&&age<STALE){const t=new Date(+old.headers.get('x-at')).toTimeString().slice(0,5);say(`Weather service busy: showing data saved at ${t}. / تعرض بيانات محفوظة الساعة ${t}`);return old}}
 if(r.status===429&&/daily/i.test(await r.clone().text().catch(()=>'')))say("Today's free weather limit for this connection is used up. It should reset after 02:00 Cairo time. / انتهى الحد اليومي المجاني، ويتجدد بعد الساعة ٢ صباحًا بتوقيت القاهرة");
 if(r.ok&&box)box.put(url,new Response(await r.clone().blob(),{headers:{'content-type':'application/json','x-at':Date.now()}})).catch(()=>{});
 return r};
})();
