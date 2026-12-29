// Home page airport cards: what the official TAF says will go wrong, and when (all times Zulu).
// TAF text -> groups still to come: {kind, from, to, vis (m), base (ft), ts}
function tafGroups(taf,now=Date.now()){
 const m=(taf||'').split(/\n(?=(?:METAR|SPECI) )/)[0].replace(/\s+/g,' ').replace(/=\s*$/,'').match(/^TAF (?:AMD |COR )?\w{4} \d{6}Z (.*)$/);if(!m)return [];
 const at=(d,h,min=0)=>{const n=new Date(now),t=new Date(Date.UTC(n.getUTCFullYear(),n.getUTCMonth(),+d,+h,+min));
  if(t-now>15*864e5)t.setUTCMonth(t.getUTCMonth()-1);if(now-t>15*864e5)t.setUTCMonth(t.getUTCMonth()+1);return +t};
 const G=m[1].split(/ (?=(?:PROB\d\d|BECMG|FM\d{6}|(?<!PROB\d\d )TEMPO)\b)/).map(s=>{
  const p=s.match(/\b(\d\d)(\d\d)\/(\d\d)(\d\d)\b/),f=s.match(/^FM(\d\d)(\d\d)(\d\d)/),w=s.split(' '),
   v=w.includes('CAVOK')?10000:w.find(x=>/^\d{4}$/.test(x)),b=[...s.matchAll(/\b(?:SCT|BKN|OVC|VV)(\d{3})/g)].map(x=>x[1]*100);
  return {kind:f?'FM':(s.match(/^(PROB\d\d(?: TEMPO)?|TEMPO|BECMG)/)||['BASE'])[0],from:f?at(f[1],f[2],f[3]):p&&at(p[1],p[2]),to:f?null:p&&at(p[3],p[4]),
   vis:v==null?null:+v,base:b.length?Math.min(...b):null,ts:/(^| )[+-]?(VC)?TS/.test(s)}});
 // the opening conditions end where a later BECMG or FM replaces the visibility
 const end=G[0].to,next=G.slice(1).find(g=>(g.kind=='BECMG'||g.kind=='FM')&&g.vis!=null);if(next)G[0].to=next.to||next.from;
 return G.filter(g=>g.from!=null&&(g.kind=='BECMG'||g.kind=='FM'?end:g.to)>now)}
const zt=t=>{const d=new Date(t);return `${String(d.getUTCDate()).padStart(2,'0')}/${String(d.getUTCHours()).padStart(2,'0')}${String(d.getUTCMinutes()).padStart(2,'0')}Z`};
function tafWhen(g,ar){const iso=t=>ar?'\u2066'+zt(t)+'\u2069':zt(t),a=iso(g.from),b=g.to&&iso(g.to),p=g.kind.match(/PROB(\d\d)/);
 if(g.kind=='FM')return ar?`من ${a}`:`from ${a}`;
 if(g.kind=='BECMG')return ar?`يبدأ بين ${a} و ${b}`:`setting in between ${a} and ${b}`;
 const range=ar?`من ${a} إلى ${b}`:`${a} to ${b}`;
 return p?(ar?`احتمال ${p[1]}٪ ${range}`:`${p[1]}% chance ${range}`):g.kind=='TEMPO'?(ar?`أحياناً ${range}`:`at times ${range}`):range}
