/* Picture view of a METAR and TAF. The raw report is always shown too and stays the reference. */
(function(){
const WX={DZ:['🌦','drizzle','رذاذ'],RA:['🌧','rain','مطر'],SN:['🌨','snow','ثلج'],GR:['🌨','hail','برد'],TS:['⛈','thunderstorm','عاصفة رعدية'],FG:['🌫','fog','ضباب'],BR:['🌫','mist','شبورة'],HZ:['😶‍🌫️','haze','غبار عالق'],FU:['💨','smoke','دخان'],DU:['🟤','dust','أتربة'],SA:['🏜','sand','رمال'],SS:['🌪','sandstorm','عاصفة رملية'],DS:['🌪','duststorm','عاصفة ترابية'],PO:['🌪','dust whirls','دوامات ترابية'],SQ:['💨','squall','هبة شديدة'],FC:['🌪','funnel cloud','قمع هوائي'],VA:['🌋','volcanic ash','رماد بركاني'],SH:['🌦','showers','زخات']};
const WXRE=new RegExp('^([+-]|VC)?(MI|BC|PR|DR|BL|SH|TS|FZ)?(('+Object.keys(WX).join('|')+'|SG|PL|GS|IC|UP|PY)*)$');
const COL=['#5aa9ff','#3ecf6a','#ffe14d','#b9814a','#ff5a50'];
// reads one group of report words; only what is present is returned
function read(words){const c={},wx=[],cl=[];for(const w of words){let m;
 if(m=w.match(/^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?KT$/))c.wind={dir:m[1]=='VRB'?null:+m[1],spd:+m[2],gust:m[3]?+m[3]:null};
 else if(w=='CAVOK'){c.vis=9999;c.cavok=true;c.wx=[];c.cl=[]}
 else if(/^\d{4}(NDV)?$/.test(w))c.vis=c.vis==null?+w.slice(0,4):Math.min(c.vis,+w.slice(0,4));
 else if(w=='NSW')c.wx=[];
 else if(/^(NSC|NCD|SKC|CLR)$/.test(w))c.cl=[];
 else if(m=w.match(/^(FEW|SCT|BKN|OVC|VV)(\d{3}|\/\/\/)(CB|TCU)?$/))cl.push({a:m[1],ft:m[2]=='///'?null:m[2]*100,t:m[3]||''});
 else if(m=w.match(/^(M?\d\d)\/(M?\d\d)?$/)){c.temp=+m[1].replace('M','-');if(m[2])c.dew=+m[2].replace('M','-')}
 else if(m=w.match(/^Q(\d{4})$/))c.qnh=+m[1];
 else if(w.length>1&&(m=w.match(WXRE))&&(m[2]||m[3]))wx.push({code:w,int:m[1]||'',keys:[m[2],...(m[3]||'').match(/../g)||[]].filter(k=>WX[k])})}
 if(wx.length)c.wx=wx;if(cl.length){c.cl=cl;delete c.cavok}
 if(c.cavok===undefined&&(c.vis!=null||c.wx))c.cavok=false;
 return c}
// colour code from visibility and lowest SCT/BKN/OVC cloud base
function colour(s){if(s.vis==null)return null;const base=Math.min(...(s.cl||[]).filter(k=>k.a!='FEW'&&k.ft!=null).map(k=>k.ft),1e9);
 const i=[9999,6000,3000,1000,0].findIndex(v=>s.vis>=v),j=base==1e9?0:base>1500?1:base>1000?2:base>=200?3:4;return COL[Math.max(i,j)]}
const at=(ref,dd,hh,mm=0)=>{const d=new Date(ref);d.setUTCDate(1);d.setUTCHours(+hh,+mm,0,0);let m=d.getUTCMonth();if(+dd<ref.getUTCDate()-15)m++;else if(+dd>ref.getUTCDate()+15)m--;d.setUTCMonth(m,+dd);return d};
// splits a TAF into its base period and change groups
function parseTaf(txt,now=new Date()){const w=String(txt).replace(/=/g,' ').trim().split(/\s+/),i=w.findIndex(x=>/^\d{4}\/\d{4}$/.test(x));if(i<0)return null;
 const per=p=>{const [a,b]=p.split('/');return [at(now,a.slice(0,2),a.slice(2)),at(now,b.slice(0,2),b.slice(2))]},[from,to]=per(w[i]);
 const groups=[];let g={type:'BASE',from,to,words:[]};
 for(let k=i+1;k<w.length;k++){const x=w[k];let m;
  if(m=x.match(/^FM(\d\d)(\d\d)(\d\d)$/)){groups.push(g);g={type:'FM',from:at(now,m[1],m[2],m[3]),to,words:[]}}
  else if(/^(BECMG|TEMPO|PROB\d\d)$/.test(x)){groups.push(g);let type=x;if(/^PROB/.test(x)&&w[k+1]=='TEMPO'){type+=' TEMPO';k++}
   const p=/^\d{4}\/\d{4}$/.test(w[k+1])?per(w[++k]):[from,to];g={type,from:p[0],to:p[1],words:[]}}
  else g.words.push(x)}
 groups.push(g);groups.forEach(x=>x.c=read(x.words));return {from,to,groups}}
// prevailing weather as blocks of time: FM replaces it, BECMG changes it when its period ends
function timeline(t){let s={...t.groups[0].c},start=t.from;const main=[],changes=[];
 for(const g of t.groups.slice(1)){
  if(g.type=='FM'||g.type=='BECMG'){const when=g.type=='FM'?g.from:g.to;if(g.type=='BECMG')changes.push({...g,s:{...s,...g.c}});
   if(when>start)main.push({from:start,to:when,s});s=g.type=='FM'?{...g.c}:{...s,...g.c};start=when}
  else changes.push({...g,s:{...s,...g.c}})}
 if(t.to>start)main.push({from:start,to:t.to,s});
 return {main,changes:changes.sort((a,b)=>a.from-b.from)}}
const T=(en,ar,a)=>a?ar:en;
const km=v=>v>=9999?'10+':v>=1000?+(v/1000).toFixed(1):v/1000;
const arrow=(w,size)=>`<svg width="${size}" height="${size}" viewBox="-24 -24 48 48" style="flex:none"><circle r="22" fill="#fff" stroke="#14243d" stroke-width="2"/><text y="-13" font-size="9" text-anchor="middle" fill="#14243d">N</text>${!w||!w.spd?'<circle r="3" fill="#14243d"/>':w.dir==null?'<text y="6" font-size="16" text-anchor="middle" fill="#14243d">↻</text>':`<path transform="rotate(${w.dir+180})" d="M0 -17L8 -3H3V14H-3V-3H-8Z" fill="#14243d"/>`}</svg>`;
const windTx=(w,a)=>!w?'–':!w.spd?T('calm','ساكنة',a):`${w.dir==null?T('variable','متغيرة',a):`<bdi dir="ltr">${String(w.dir).padStart(3,'0')}°</bdi>`} <bdi dir="ltr">${w.spd}${w.gust?' G'+w.gust:''}</bdi> ${T('kt','عقدة',a)}`;
const wxTx=(l,a)=>(l||[]).map(x=>x.keys.map(k=>WX[k][0]).filter((v,i,s)=>s.indexOf(v)==i).join('')+' '+(x.int=='+'?T('heavy ','شديد ',a):x.int=='-'?T('light ','خفيف ',a):x.int=='VC'?T('nearby ','قريب ',a):'')+(x.keys.map(k=>WX[k][a?2:1]).join(' ')||x.code)).join(', ');
const CL={FEW:['few','قليل'],SCT:['scattered','متفرق'],BKN:['broken','كثيف'],OVC:['overcast','مغطى'],VV:['sky hidden','السماء محجوبة']},AMT={FEW:'☁',SCT:'☁☁',BKN:'☁☁☁',OVC:'☁☁☁☁',VV:'▓▓▓▓'};
const clTx=(s,a)=>s.cl?.length?[...s.cl].sort((p,q)=>(q.ft??0)-(p.ft??0)).map(k=>`<div style="white-space:nowrap">${AMT[k.a]} <bdi>${CL[k.a][a?1:0]} ${k.ft==null?'':k.ft.toLocaleString('en-GB')+' ft'} ${k.t}</bdi></div>`).join(''):s.cavok?T('☀ CAVOK: no significant cloud','☀ لا سحب مؤثرة (CAVOK)',a):s.cl?T('☀ No significant cloud','☀ لا سحب مؤثرة',a):'–';
const card=(title,body)=>`<div style="flex:1 1 130px;border:1px solid #9aa7bd;border-radius:10px;padding:6px 8px;background:#fff;color:#14243d"><small style="display:block;opacity:.7">${title}</small>${body}</div>`;
function metarViz(txt,a){const s=read(String(txt).split(/\s(?:RMK|NOSIG|BECMG|TEMPO)\b/)[0].split(/\s+/)),tm=String(txt).match(/\b\d\d(\d\d)(\d\d)Z\b/),c=colour(s);
 if(s.vis==null&&!s.wind)return '';
 return `<p style="margin:6px 0 2px"><b>${T('Now (METAR','الآن (ميتار',a)}${tm?` <bdi>${tm[1]}:${tm[2]}Z</bdi>`:''})</b></p><div style="display:flex;flex-wrap:wrap;gap:6px">`+
 card(T('Wind (arrow: blowing to)','الرياح (السهم: اتجاه الهبوب)',a),`<div style="display:flex;gap:6px;align-items:center">${arrow(s.wind,52)}<b>${windTx(s.wind,a)}</b></div>`)+
 card(T('Visibility','الرؤية',a),`<b style="font-size:1.3em"><bdi>${s.vis==null?'–':km(s.vis)+' km'}</bdi></b><div style="height:12px;border-radius:6px;background:#e4e8f0;overflow:hidden"><div style="height:12px;width:${s.vis==null?0:Math.max(4,Math.min(100,s.vis/100))}%;background:${c||'#999'}"></div></div>${s.wx?.length?`<div>${wxTx(s.wx,a)}</div>`:''}`)+
 card(T('Cloud (height above airport)','السحب (الارتفاع فوق المطار)',a),clTx(s,a))+
 card(T('Temperature / pressure','الحرارة / الضغط',a),`<b style="font-size:1.3em">🌡 <bdi>${s.temp??'–'}°C</bdi></b><div><bdi>${T('dew point','نقطة الندى',a)} ${s.dew??'–'}°</bdi></div><div><bdi>QNH ${s.qnh??'–'}</bdi></div>`)+'</div>'}
function tafViz(txt,a,now,flt){const t=parseTaf(txt,now);if(!t)return '';const {main,changes}=timeline(t),nowP=flt?.t||now||new Date(),
 // a TAF issued ahead of time has not started yet: begin the axis at now so the red line still shows
 start=nowP<t.from&&t.from-nowP<216e5?nowP:t.from,span=t.to-start,
 pos=d=>Math.max(0,Math.min(100,(d-start)/span*100)),
 tz=flt?.tz===null?'UTC':flt?.tz||'Africa/Cairo',abroad=tz!=='Africa/Cairo',
 hm=d=>d.toLocaleTimeString('en-GB',{timeZone:tz,hour:'2-digit',minute:'2-digit'}),
 dm=d=>d.toLocaleDateString(a?'ar-EG':'en-GB',{timeZone:tz,weekday:'short'}),
 z=flt?.t?flt.t.toISOString().slice(11,16).replace(':','')+'Z':'',
 at_=!abroad?`Cairo (${z})`:tz==='UTC'?'Zulu':`local in ${flt.place} (${z})`,atAr=!abroad?`بتوقيت القاهرة (${z})`:tz==='UTC'?'زولو':`بالتوقيت المحلي في ${flt.place} (${z})`,
 tx=(s,c)=>[c.wind&&windTx(s.wind,a),c.vis!=null&&(c.cavok?'CAVOK':`${T('vis','رؤية',a)} <bdi>${km(s.vis)} km</bdi>`),c.wx&&!c.cavok&&(wxTx(s.wx,a)||T('weather ends','انتهاء الظاهرة',a)),c.cl&&!c.cavok&&(s.cl.length?s.cl.map(k=>`<bdi>${k.a} ${k.ft??''} ft ${k.t}</bdi>`).join(' '):T('no significant cloud','لا سحب مؤثرة',a))].filter(Boolean).join(' · '),
 mark=nowP>=start&&nowP<t.to?`<div style="position:absolute;top:0;bottom:0;left:${pos(nowP)}%;border-left:3px solid #c0392b"></div>`:'',
 bar=(f,e,c,dash)=>`<div dir="ltr" style="position:relative;height:16px;background:#e4e8f0;border-radius:4px"><div style="position:absolute;top:0;bottom:0;left:${pos(f)}%;width:${pos(e)-pos(f)}%;background:${c||'#999'};border:1px ${dash?'dashed':'solid'} #14243d;border-radius:4px;box-sizing:border-box"></div>${mark}</div>`,
 row=(label,f,e,s,c,dash)=>`<div style="margin:6px 0"><div><b><bdi>${dm(f)} ${hm(f)}</bdi> – <bdi>${dm(e)==dm(f)?'':dm(e)+' '}${hm(e)} ${tz==='UTC'?'Z':'LT'}</bdi></b>${label?` <b style="border:1px solid #14243d;border-radius:5px;padding:0 5px">${label}</b>`:''} ${tx(s,c)}</div>${bar(f,e,colour(s),dash)}</div>`,
 lab=y=>{const p=y.match(/PROB(\d\d)/),tmp=/TEMPO/.test(y);return y=='BECMG'?T('changing to','يتحول إلى',a):p?`${p[1]}% ${T(tmp?'chance, at times':'chance',tmp?'احتمال، أحياناً':'احتمال',a)}`:T('at times','أحياناً',a)},
 ticks=[0,.25,.5,.75,1].map(k=>`<span>${hm(new Date(+start+span*k))}</span>`).join('');
 return `<p style="margin:10px 0 2px"><b>${!abroad?T('Forecast (TAF), Cairo local time (LT)','التوقعات (تاف)، بالتوقيت المحلي للقاهرة (LT)',a):tz==='UTC'?T('Forecast (TAF), Zulu time (Z)','التوقعات (تاف)، بتوقيت زولو (Z)',a):T(`Forecast (TAF), local time in ${flt.place} (LT)`,`التوقعات (تاف)، بالتوقيت المحلي في ${flt.place} (LT)`,a)}</b></p><div style="border:1px solid #9aa7bd;border-radius:10px;padding:6px 8px;background:#fff;color:#14243d"><small>${T('Main conditions','الحالة الأساسية',a)}</small>${main.map(m=>row('',m.from,m.to,m.s,m.s)).join('')}${changes.length?`<small>${T('Changes (dashed bar)','التغيرات (الشريط المتقطع)',a)}</small>${changes.map(g=>row(lab(g.type),g.from,g.to,g.s,g.c,1)).join('')}`:''}<div dir="ltr" style="display:flex;justify-content:space-between;font-size:.8em">${ticks}</div><small>${T('Bar colour = colour code from visibility and cloud.','لون الشريط = رمز الألوان حسب الرؤية والسحب.',a)} ${!flt?T('Red line = now.','الخط الأحمر = الآن.',a):mark?T(`Red line = your ${flt.en} time, ${hm(flt.t)} ${at_}.`,`الخط الأحمر = وقت ${flt.ar}، ${hm(flt.t)} ${atAr}.`,a):T(`This TAF does not reach your ${flt.en} time, so there is no red line.`,`هذا التقرير لا يغطي وقت ${flt.ar}.`,a)} ${T('Check against the raw report.','راجع التقرير الأصلي.',a)}</small></div>`}
const viz=(metar,taf,ar,now,flt)=>{try{return (metar?metarViz(metar,ar):'')+(taf?tafViz(taf,ar,now,flt):'')}catch(e){return ''}};
if(typeof window!='undefined')window.wxViz=viz;else module.exports={read,parseTaf,timeline,colour,viz};
})();
