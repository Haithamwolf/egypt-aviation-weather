// Home page: the NOTAMs with the most effect on flying, in force now or within 24 hours. Needs nview.js (plain words).
// ponytail: ranked by keywords and start/end dates only, daily hours inside a NOTAM are not read
function notamTop(doc,now){
 const stamp=d=>d.toISOString().replace(/\D/g,'').slice(0,12),from=stamp(now),to=stamp(new Date(+now+864e5));
 const K=[[/\b(RWY|RUNWAY)\b[\s\S]*\b(CLSD|CLOSED)\b|\b(AD|AERODROME|AIRPORT)\s+(IS\s+)?CLSD\b/,0],[/APPROACH|\bSID\b|\bSTAR\b|\bILS\b|VOR|\bNDB\b|\bDME\b|PROCEDURE|MINIMA/,1],[/DANGER|RESTRICTED|PROHIBITED|MIL EXER|AIRSPACE|ATS RTE|\bAWY\b|PARAGLID|PARACHUT|\bUAS\b|FIRING/,2],[/\bTWY\b|APRON|STAND/,3]];
 const out=[[],[],[],[]];
 for(const [k,v] of Object.entries(doc.n)){const t=v.t.toUpperCase().replace(/\s+/g,' ');
  if(!v.i.startsWith('HE')||/CHECKLIST|TRIGGER NOTAM/.test(t)||v.s>to||v.e&&v.e<from)continue;
  const c=K.find(r=>r[0].test(t));if(c)out[c[1]].push({k,i:v.i,s:v.s,e:v.e,t:v.t.replace(/\s+/g,' '),later:v.s>from})}
 out.forEach(a=>a.sort((p,q)=>(p.i==='HECC')-(q.i==='HECC')||p.i.localeCompare(q.i)||p.s.localeCompare(q.s)));return out}
if(typeof document!=='undefined')fetch('notams.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw r.status;return r.json()}).then(doc=>{
 const G=notamTop(doc,new Date()),x=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]),
  M='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' '),d=t=>t?`${t.slice(6,8)} ${M[t.slice(4,6)-1]} ${t.slice(8,12)}Z`:'UFN',
  li=n=>{const p=plain(n.t.replace(/\bDUE TO\b/g,'because of'));return `<li style="margin-bottom:6px"><details><summary><b>${n.i==='HECC'?'Cairo FIR':n.i}</b> · ${n.later?'from '+d(n.s)+' · ':''}until ${d(n.e)}<br><small>${x(p.length>110?p.slice(0,110)+'…':p)}</small></summary><small>${x(n.k)}<br>${x(n.t)}</small></details></li>`},
  H=['⛔ Runway or aerodrome closed / إغلاق ممر أو مطار','📡 Approach, procedure or navaid / الاقتراب والمساعدات الملاحية','⚠ Airspace: exercises, danger areas, activity / المجال الجوي','🚧 Taxiway or apron / ممرات أرضية'];
 const box=document.createElement('div');box.className='box';box.id='notamsum';
 box.innerHTML=`<h3>Key NOTAMs now and next 24 h / أهم الإعلانات الملاحية</h3>`+H.map((h,i)=>G[i].length?`<details ${i<2?'open':''}><summary><b>${h} (${G[i].length})</b></summary><ul dir="ltr" style="text-align:left">${G[i].map(li).join('')}</ul></details>`:`<p>${h}: none received / لم يصل شيء</p>`).join('')+`<p><small>Partial list, not official, updated ${x(doc.updated||'-')}. It can miss NOTAMs, and "none received" does not mean there are none. Daily hours are inside the text. Check the official briefing before flight. / قائمة جزئية وغير رسمية. Sources: NOTAMET (notamet.com, CC BY 4.0), FAA SWIM.</small></p>`;
 document.getElementById('today').before(box)}).catch(()=>{});
