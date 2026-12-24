// NOTAM display: by airport, most urgent first, readable validity, airway on the planned route flagged
function notamHtml(list,ids,route){
 const x=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
 const M='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' '),when=t=>t?`${t.slice(6,8)} ${M[t.slice(4,6)-1]} ${t.slice(0,4)} ${t.slice(8,10)}${t.slice(10,12)}Z`:'further notice / حتى إشعار آخر';
 const awys=(route.match(/\b[A-Z]\d{1,4}\b/g)||[]);
 const K=[[/CHECKLIST|TRIGGER NOTAM/,5,'Publication notice / إشعار نشر'],[/\b(RWY|RUNWAY)\b[\s\S]*\b(CLSD|CLOSED)\b|\bAD\b[^.]*\bCLSD\b/,0,'Runway or aerodrome closed / إغلاق ممر أو مطار'],[/APPROACH|\bSID\b|\bSTAR\b|\bILS\b|VOR|\bNDB\b|\bDME\b|PROCEDURE|MINIMA|\bRWY\b/,1,'Runway, approach or navaid / ممر أو اقتراب أو مساعد ملاحي'],[/DANGER|RESTRICTED|PROHIBITED|MIL EXER|AIRSPACE|ATS RTE|\bAWY\b|\bFIR\b|PARAGLID|PARACHUT|\bUAS\b|FIRING/,2,'Airspace / المجال الجوي'],[/\bTWY\b|APRON|STAND/,3,'Taxiway or apron / ممرات أرضية']];
 return ids.map(id=>{const a=list.filter(([,v])=>v.i===id).map(([k,v])=>{const c=K.find(r=>r[0].test(v.t.toUpperCase()))||[0,4,'Other / أخرى'];
   const hit=awys.filter(w=>new RegExp('\\b'+w+'\\b').test(v.t));return {k,v,rank:hit.length&&c[1]<5?-1:c[1],tag:c[2],hit}}).sort((p,q)=>p.rank-q.rank||p.v.s.localeCompare(q.v.s));
  return `<h3>${x(id)}${id==='HECC'?' (Cairo FIR)':''}: ${a.length}</h3>`+(a.length?a.map(n=>`<p style="margin-bottom:2px">${n.rank<1?'⚠ ':''}<b>${n.hit.length&&n.rank<0?`ON YOUR ROUTE (${n.hit.join(', ')}) / على خط سيرك · `:''}${n.tag}</b><br><small>${x(n.k.replace(id+' ',''))} · ${when(n.v.s)} → ${when(n.v.e)}</small></p><pre style="margin-top:0">${x(n.v.t.replace(/\r/g,''))}</pre>`).join(''):'<p>None received. This does not mean there are none. / لم يصل شيء، وهذا لا يعني عدم وجودها.</p>')}).join('')}
// Source data: notams.json (NOTAMET CC BY 4.0, FAA SWIM). Advisory only, not a NOTAM briefing.
// Order within each airport: airway on the planned route, runway or aerodrome closures, approach and navaids, airspace, taxiways, then publication notices.
