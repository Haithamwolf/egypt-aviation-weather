const RW={};
const RL={en:{h:'Runways and take-off direction',to:'Take-off',rw:'RWY',w:'Wind',hd:'Head / tail',x:'Crosswind',head:'head',tail:'tail',any:'any (light or variable)',best:'BEST',calm:'calm',none:'no wind data',n:'Take off into the wind: the runway end with the most headwind. Figures use the steady wind; gust crosswind in brackets. Runway data: OurAirports. Check NOTAMs, ATC runway in use and aircraft limits.'},
ar:{h:'الممرات واتجاه الإقلاع',to:'الإقلاع',rw:'الممر',w:'الرياح',hd:'رياح أمامية / خلفية',x:'رياح عرضية',head:'أمامية',tail:'خلفية',any:'أي اتجاه (رياح خفيفة أو متغيرة)',best:'الأفضل',calm:'ساكنة',none:'لا توجد بيانات رياح',n:'الإقلاع عكس اتجاه الريح: طرف الممر صاحب أكبر رياح أمامية. الأرقام للرياح المستمرة، والعرضية مع الهبات بين قوسين. بيانات الممرات: OurAirports. راجع النوتام والممر المستخدم وحدود الطائرة.'}};
const windOf=t=>{const m=(t||'').match(/(?:^|\s)(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?KT(?:\s|$)/);return m?[m[1]=='VRB'?null:+m[1],+m[2],m[3]?+m[3]:null]:null};
function rwyEnds(id,dir,kt,gust){return (RW[id]||[]).flatMap(([a,b,h])=>[[a,h],[b,(h+180)%360]]).map(([n,h])=>{const d=(dir-h)*Math.PI/180;
return {n,h,head:Math.round(kt*Math.cos(d))||0,x:Math.round(Math.abs(kt*Math.sin(d))),side:Math.sin(d)<0?'L':'R',gx:gust?Math.round(Math.abs(gust*Math.sin(d))):null}})}
function takeoff(id,w){if(!RW[id]||!w||w[0]==null||w[1]<3)return null;const e=rwyEnds(id,...w),m=Math.max(...e.map(x=>x.head));return e.filter(x=>x.head>=m-1)}
function rwySvg(id,w){const R=RW[id],P=(deg,r)=>[(100+r*Math.sin(deg*Math.PI/180)).toFixed(1),(100-r*Math.cos(deg*Math.PI/180)).toFixed(1)];
const best=(takeoff(id,w)||[]).map(x=>x.n);
const strip=([a,b,h],i)=>{const s=(i-(R.length-1)/2)*(R.filter(r=>Math.abs(r[2]-h)<8).length>1?14:0),o=P(h+90,s),p=P(h+180,58),q=P(h,58),dx=o[0]-100,dy=o[1]-100;
return `<g transform="translate(${dx} ${dy})"><line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${best.includes(a)||best.includes(b)?'#3ecf6a':'#7d8aa0'}" stroke-width="7"/>${[[a,p,h+180],[b,q,h]].map(([n,e,g])=>{const t=P(g,72);return `<text x="${t[0]}" y="${+t[1]+4}" text-anchor="middle" font-size="11" font-weight="bold" fill="${best.includes(n)?'#3ecf6a':'currentColor'}">${n}</text>`}).join('')}</g>`};
let arrow='';if(w&&w[0]!=null&&w[1]>0){const a=P(w[0],92),b=P(w[0],24),l=P(w[0]-14,38),r=P(w[0]+14,38);arrow=`<path d="M${a}L${b}M${l}L${b}L${r}" fill="none" stroke="#3b9dff" stroke-width="4"/>`}
return `<svg viewBox="0 0 200 200" style="width:100%;max-width:260px;display:block;margin:auto" direction="ltr"><circle cx="100" cy="100" r="96" fill="none" stroke="currentColor" opacity=".25"/><text x="100" y="12" text-anchor="middle" font-size="10" fill="currentColor">N</text>${R.map(strip).join('')}${arrow}</svg>`}
function rwyBox(id,rows,lang){const t=RL[lang];rows=rows.filter(r=>r[1]&&r[1][1]!=null);if(!RW[id])return '';if(!rows.length)return `<h4>${t.h}</h4><p>${t.none}</p>`;
const [lab,w]=rows[0],ws=v=>v[1]<1?t.calm:`${v[0]==null?'VRB':String(Math.round(v[0])).padStart(3,'0')+'°'} ${Math.round(v[1])}${v[2]?'G'+Math.round(v[2]):''} kt`;
const sum=v=>{const b=takeoff(id,v);return b?`<b>${t.rw} ${b.map(x=>x.n).join(' / ')}</b> · ${Math.abs(b[0].head)} ${b[0].head<0?t.tail:t.head} · ${t.x} ${b[0].x}${b[0].gx!=null?` (${b[0].gx})`:''}`:t.any};
const top=(takeoff(id,w)||[]).map(x=>x.n);
const ends=w[0]==null?'':`<table><tr><th>${t.rw}</th><th>${t.hd} (kt)</th><th>${t.x} (kt)</th></tr>${rwyEnds(id,...w).sort((p,q)=>q.head-p.head).map(e=>`<tr${top.includes(e.n)?' style="background:rgba(62,207,106,.28)"':''}><td><b>${e.n}</b>${top.includes(e.n)?` <b style="color:#3ecf6a">✓ ${t.best}</b>`:''}</td><td style="color:${e.head<0?'#ff5a50':'#3ecf6a'}">${Math.abs(e.head)} ${e.head<0?t.tail:t.head}</td><td dir="ltr">${e.x} ${e.x?e.side:''}${e.gx!=null?` (${e.gx})`:''}</td></tr>`).join('')}</table>`;
return `<h4>${t.h}</h4>${rwySvg(id,w)}<table><tr><th></th><th>${t.w}</th><th>${t.to}</th></tr>${rows.map(([l,v])=>`<tr><th>${l}</th><td dir="ltr">${ws(v)}</td><td>${sum(v)}</td></tr>`).join('')}</table><p><small>${lab}:</small></p>${ends}<p><small>${t.n}</small></p>`}
const CS=[['BLUE',9999,'—','#5aa9ff','أزرق'],['GREEN',6000,'> 1500 ft','#3ecf6a','أخضر'],['YELLOW',3000,'1001–1500 ft','#ffe14d','أصفر'],['BROWN',1000,'200–1000 ft','#b9814a','بني'],['RED',0,'< 200 ft','#ff5a50','أحمر']];
const colourState=(vis,base,rain)=>vis==null?null:CS[Math.max(CS.findIndex(c=>vis>=c[1]),base==null?0:base>1500?1:base>1000?2:base>=200?3:4,rain>0?2:0)];
const chip=c=>c?`<b class="k" style="background:${c[3]};color:#000;border:1px solid #000;border-radius:6px;padding:0 6px">${c[0]}</b>`:'–';
const rad=d=>d*Math.PI/180,deg=r=>(r*180/Math.PI+360)%360,MV=5; // Egypt magnetic variation ~5E
function gc(a,b){const [p1,l1,p2,l2]=[...a,...b].map(rad),d=2*Math.asin(Math.sqrt(Math.sin((p2-p1)/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin((l2-l1)/2)**2));
return {nm:d*3440.065,d,at:f=>{const A=Math.sin((1-f)*d)/Math.sin(d),B=Math.sin(f*d)/Math.sin(d),x=A*Math.cos(p1)*Math.cos(l1)+B*Math.cos(p2)*Math.cos(l2),y=A*Math.cos(p1)*Math.sin(l1)+B*Math.cos(p2)*Math.sin(l2),z=A*Math.sin(p1)+B*Math.sin(p2);return [Math.atan2(z,Math.hypot(x,y))*180/Math.PI,Math.atan2(y,x)*180/Math.PI]}}}
const course=(a,b)=>{const [p1,l1,p2,l2]=[...a,...b].map(rad);return deg(Math.atan2(Math.sin(l2-l1)*Math.cos(p2),Math.cos(p1)*Math.sin(p2)-Math.sin(p1)*Math.cos(p2)*Math.cos(l2-l1)))};
function solve(tas,crs,dir,spd){const a=rad(dir-crs),head=spd*Math.cos(a),x=spd*Math.sin(a),gs=Math.abs(x)<tas?Math.sqrt(tas*tas-x*x)-head:0;return {head,x,gs,wca:gs>0?Math.asin(x/tas)*180/Math.PI:0}}
const PL=[[1000,4],[925,25],[850,48],[700,99],[600,138],[500,183],[400,236],[300,301],[250,340],[200,387],[150,446]];
function atFL(h,i,fl){let k=PL.findIndex(p=>p[1]>=fl);if(k<0)k=PL.length-1;const hi=PL[k],lo=PL[Math.max(k-1,0)],f=hi===lo?0:Math.min(1,Math.max(0,(fl-lo[1])/(hi[1]-lo[1])));
const v=(n,p)=>h[`${n}_${p}hPa`][i],mix=(a,b)=>a+(b-a)*f,uv=p=>{const s=v('wind_speed',p),d=rad(v('wind_direction',p));return [s*Math.sin(d),s*Math.cos(d)]},a=uv(lo[0]),b=uv(hi[0]),u=mix(a[0],b[0]),w=mix(a[1],b[1]);
if(v('wind_speed',hi[0])==null||v('wind_speed',lo[0])==null)return null;
return {dir:deg(Math.atan2(u,w)),spd:Math.hypot(u,w),t:mix(v('temperature',lo[0]),v('temperature',hi[0])),cc:Math.max(v('cloud_cover',lo[0])??0,v('cloud_cover',hi[0])??0)}}
function corridor(G){const n=Math.min(32,Math.max(6,Math.round(G.nm/12))),W=Math.min(10,Math.max(4,G.nm*0.035));
return [...Array(n+1)].map((_,i)=>{const p=G.at(i/n);if(!i||i===n)return [p];const c=rad(course(G.at((i-1)/n),G.at((i+1)/n))+90);
return [-6,-5,-4,-3,-2,-1,0,1,2,3,4,5,6].map(k=>[p[0]+k*W*Math.cos(c)/60,p[1]+k*W*Math.sin(c)/60/Math.cos(rad(p[0]))])})}
// Fewest straight legs that are still low and clear: a turn has to pay for itself (turn fee), so small ground
// differences no longer make the line zigzag. Row i of `rows` crosses the corridor; legs may join any two rows.
function lowRoute(rows,elev,maxFt,wx){const n=rows.length-1,mid=i=>rows[i].length>1?6:0,D=gc(rows[0][0],rows[n][0]).nm,fee=Math.max(10,D*.06);
const best=rows.map(r=>r.map(()=>null));best[0][0]={c:0};
for(let k=1;k<=n;k++)for(let l=0;l<rows[k].length;l++)for(let i=0;i<k;i++)for(let j=0;j<rows[i].length;j++){const from=best[i][j],o1=j-mid(i),o2=l-mid(k);
if(!from||Math.abs(o2-o1)>2*(k-i))continue;const d=gc(rows[i][j],rows[k][l]).nm/(k-i);let c=from.c+fee;
for(let m=i+1;m<=k&&(!best[k][l]||c<best[k][l].c);m++){const x=mid(m)+o1+(o2-o1)*(m-i)/(k-i),a=Math.floor(x),z=Math.ceil(x),e=Math.max(elev[m][a],elev[m][z]);
c+=d*(1+e/3000+(e+500>maxFt?25:0)+(wx?Math.max(wx[m][a],wx[m][z]):0))}
if(!best[k][l]||c<best[k][l].c)best[k][l]={c,i,j}}
const turns=[n],pts=[rows[n][0]];
for(let k=n,l=0;k;){const {i,j}=best[k][l],o1=j-mid(i),o2=l-mid(k);
for(let m=k-1;m>=i;m--){const x=mid(m)+o1+(o2-o1)*(m-i)/(k-i),a=Math.floor(x),p=rows[m][a],q=rows[m][Math.ceil(x)];pts.unshift([p[0]+(q[0]-p[0])*(x-a),p[1]+(q[1]-p[1])*(x-a)])}
turns.unshift(i);k=i;l=j}
return {pts,turns}}
function along(line,m){const d=[0];for(let i=1;i<line.length;i++)d.push(d[i-1]+gc(line[i-1],line[i]).nm);const nm=d[d.length-1];
return [...Array(m)].map((_,i)=>{const x=nm*i/(m-1);let k=1;while(k<d.length-1&&d[k]<x)k++;const f=(x-d[k-1])/(d[k]-d[k-1]||1),a=line[k-1],b=line[k];
return {p:[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f],x}})}
const WL=[1000,925,850,700,600,500,400,300,250,200];
function column(h,i,altFt){const L=WL.map(p=>({z:PL.find(x=>x[0]===p)[1]*100,cc:h[`cloud_cover_${p}hPa`][i]??0,t:h[`temperature_${p}hPa`][i],s:h[`wind_speed_${p}hPa`][i],d:h[`wind_direction_${p}hPa`][i]}));
const cells=L.map((l,k)=>({h0:k?(L[k-1].z+l.z)/2:0,h1:k<L.length-1?(L[k+1].z+l.z)/2:l.z+2500,cc:l.cc,t:l.t,cloud:l.cc>=50,ice:l.cc>=50&&l.t<=0&&l.t>=-20}));
const turb=L.slice(1).map((b,k)=>{const a=L[k];if(a.s==null||b.s==null)return null;const u=x=>x.s*Math.sin(rad(x.d)),v=x=>x.s*Math.cos(rad(x.d)),sh=Math.hypot(u(b)-u(a),v(b)-v(a))/((b.z-a.z)/1000);return sh>=4?{h0:a.z,h1:b.z,sev:sh>=6?'moderate':'light'}:null}).filter(Boolean);
const at=cells.find(c=>altFt>=c.h0&&altFt<c.h1)||cells[cells.length-1],tb=turb.filter(t=>altFt>=t.h0-1000&&altFt<=t.h1+1000),fz=h.freezing_level_height[i];
return {cells,turb,fz:fz==null?null:Math.round(fz*3.2808),tAlt:at.t,ice:at.ice,turbAlt:tb.some(t=>t.sev==='moderate')?'moderate':tb.length?'light':null}}
function hazards(w){const red=[w.ts&&'thunderstorm',w.vis!=null&&w.vis<1500&&'very low visibility'].filter(Boolean),amber=[w.rain>0&&'rain',w.vis!=null&&w.vis>=1500&&w.vis<5000&&'low visibility',w.base!=null&&w.agl<1500&&'low cloud',w.ice&&'icing at your level',w.turbAlt&&w.turbAlt+' turbulence at your level',w.gust>=30&&'strong surface gusts'].filter(Boolean);
return {list:[...red,...amber],colour:red.length?'#d32f2f':amber.length?'#f59f00':'#2f9e44'}}
const CLD={FEW:'few (1-2 eighths)',SCT:'scattered (3-4 eighths)',BKN:'broken (5-7 eighths)',OVC:'overcast'},WXW={MI:'shallow',PR:'partial',BC:'patches of',DR:'low drifting',BL:'blowing',SH:'showers of',TS:'thunderstorm with',FZ:'freezing',DZ:'drizzle',RA:'rain',SN:'snow',SG:'snow grains',IC:'ice crystals',PL:'ice pellets',GR:'hail',GS:'small hail',UP:'unknown precipitation',BR:'mist',FG:'fog',FU:'smoke',VA:'volcanic ash',DU:'widespread dust',SA:'sand',HZ:'haze',PY:'spray',PO:'dust whirls',SQ:'squalls',FC:'funnel cloud',SS:'sandstorm',DS:'duststorm'};
function decode(rep){const dh=s=>`day ${+s.slice(0,2)} ${s.slice(2,4)}:00Z`,lines=[],T=rep.replace(/=\s*$/,'').trim().split(/\s+/);let cur=[],st=false,m;const push=()=>{if(cur.length)lines.push(cur.join(', '));cur=[]};
for(const k of T){
if(/^(METAR|SPECI|TAF|AMD|COR|AUTO)$/.test(k))continue;
if(!st&&/^[A-Z]{4}$/.test(k)){st=true;continue}
if(k==='RMK'){cur.push('remarks not decoded');break}
if(m=k.match(/^(\d\d)(\d\d)(\d\d)Z$/))cur.push(`issued day ${+m[1]} at ${m[2]}:${m[3]}Z`);
else if(m=k.match(/^(\d{4})\/(\d{4})$/))cur.push(`from ${dh(m[1])} to ${dh(m[2])}`);
else if(m=k.match(/^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS)$/))cur.push(+m[2]===0?'wind calm':`wind ${m[1]==='VRB'?'variable':'from '+m[1]+'°'} at ${+m[2]} ${m[4]==='KT'?'kt':'m/s'}${m[3]?', gusting '+ +m[3]:''}`);
else if(m=k.match(/^(\d{3})V(\d{3})$/))cur.push(`direction varying ${m[1]}° to ${m[2]}°`);
else if(k==='CAVOK')cur.push('CAVOK: visibility 10 km or more, no significant cloud or weather');
else if(/^\d{4}(NDV|N|S|E|W|NE|NW|SE|SW)?$/.test(k))cur.push(k.startsWith('9999')?'visibility 10 km or more':`visibility ${+k.slice(0,4)} m${k.slice(4)&&k.slice(4)!=='NDV'?' to the '+k.slice(4):''}`);
else if(/^P?\d*\/?\d+SM$/.test(k))cur.push(`visibility ${k.replace('SM','').replace('P','more than ')} statute miles`);
else if(m=k.match(/^R(\d\d[LCR]?)\/([PM]?\d{4})/))cur.push(`runway ${m[1]} visual range ${m[2].replace('P','over ').replace('M','under ')} m`);
else if(m=k.match(/^(FEW|SCT|BKN|OVC)(\d{3}|\/\/\/)(CB|TCU)?/))cur.push(`${CLD[m[1]]} cloud${m[2]==='///'?'':' at '+(m[2]*100).toLocaleString('en-GB')+' ft'}${m[3]?m[3]==='CB'?' (thunder cloud, CB)':' (towering cumulus)':''}`);
else if(m=k.match(/^VV(\d{3})/))cur.push(`sky obscured, vertical visibility ${m[1]*100} ft`);
else if(/^(NSC|SKC|NCD|CLR)$/.test(k))cur.push('no significant cloud');
else if(k==='NSW')cur.push('weather ending');
else if(m=k.match(/^(M?\d\d)\/(M?\d\d)$/))cur.push(`temperature ${m[1].replace('M','-')*1}°C, dew point ${m[2].replace('M','-')*1}°C`);
else if(m=k.match(/^Q(\d{4})$/))cur.push(`QNH ${+m[1]} hPa`);
else if(m=k.match(/^A(\d{4})$/))cur.push(`altimeter ${(m[1]/100).toFixed(2)} inHg`);
else if(m=k.match(/^T([XN])(M?\d\d)\/(\d{4})Z$/))cur.push(`${m[1]==='X'?'maximum':'minimum'} temperature ${m[2].replace('M','-')*1}°C at ${dh(m[3])}`);
else if(k==='NOSIG')cur.push('no significant change expected');
else if(k==='BECMG'){push();cur.push('BECOMING')}
else if(k==='TEMPO'||k==='INTER'){if(!/^Chance \d+%$/.test(cur.join()))push();cur.push('TEMPORARILY')}
else if(m=k.match(/^PROB(\d\d)$/)){push();cur.push(`Chance ${m[1]}%`)}
else if(m=k.match(/^FM(\d\d)(\d\d)(\d\d)$/)){push();cur.push(`FROM day ${+m[1]} ${m[2]}:${m[3]}Z`)}
else if(m=k.match(/^(FM|TL|AT)(\d\d)(\d\d)$/))cur.push(`${{FM:'from',TL:'until',AT:'at'}[m[1]]} ${m[2]}:${m[3]}Z`);
else if(m=k.match(/^(-|\+|VC|RE)?((?:MI|PR|BC|DR|BL|SH|TS|FZ|DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PY|PO|SQ|FC|SS|DS)+)$/))cur.push([{'-':'light','+':'heavy',VC:'nearby',RE:'recent'}[m[1]],...m[2].match(/../g).map(c=>WXW[c])].filter(Boolean).join(' ').replace(/ with$/,''));
else cur.push(`${k} (not decoded)`)}
push();return lines}
function profile(q,ft,plan,safe,wps,wx,obs){const nm=q[q.length-1].x||1,st=Array.isArray(plan)?plan:[[0,nm,plan]],alt=Math.max(...st.map(s=>s[2])),at=x=>(st.find(s=>x<s[1])||st[st.length-1])[2],top=Math.ceil(Math.max(alt+3000,alt*1.25,safe*1.2,...ft.map(h=>h*1.2))/1000)*1000,X=x=>50+x/nm*640,Y=h=>260-h/top*240;
const g=q.map((s,i)=>`${X(s.x).toFixed(1)},${Y(Math.max(0,ft[i])).toFixed(1)}`).join(' '),ln=(h,c,dash,t,x)=>`<path d="M50 ${Y(h)}H690" stroke="${c}" stroke-width="2"${dash}/><text x="${x}" y="${Y(h)-4}" font-size="11" fill="${c}">${t} ${h.toLocaleString('en-GB')} ft</text>`;
const a=ft[0],z=ft[ft.length-1],first=st[0][2],last=st[st.length-1][2];let up=Math.max(0,first-a)*.002,dn=Math.max(0,last-z)*.003;if(up+dn>nm){const k=nm/(up+dn);up*=k;dn*=k}
const mid=st.slice(1).map((s,i)=>`${X(Math.max(up,s[0]-nm*.01))},${Y(st[i][2])} ${X(Math.min(nm-dn,s[0]+nm*.01))},${Y(s[2])}`).join(' ');
const fly=`<polyline points="${X(0)},${Y(Math.max(0,a))} ${X(up)},${Y(first)} ${mid} ${X(nm-dn)},${Y(last)} ${X(nm)},${Y(Math.max(0,z))}" fill="none" stroke="#1558b0" stroke-width="2.5"/>`+st.map(s=>`<text x="${X((s[0]+Math.min(s[1],nm))/2)}" y="${Y(s[2])-4}" font-size="11" text-anchor="middle" fill="#1558b0">${st.length>1?'':'Planned '}${s[2].toLocaleString('en-GB')} ft</text>`).join('');
const S=wx||[],W=640/Math.max(1,S.length),x0=w=>Math.max(50,X(w.x)-W/2),x1=w=>Math.min(690,X(w.x)+W/2),box=(w,h0,h1,fill,op)=>h0<top&&x1(w)>x0(w)?`<rect x="${x0(w).toFixed(1)}" y="${Y(Math.min(h1,top)).toFixed(1)}" width="${(x1(w)-x0(w)).toFixed(1)}" height="${(Y(h0)-Y(Math.min(h1,top))).toFixed(1)}" fill="${fill}" opacity="${op}"/>`:'';
const air=S.map((w,n)=>(w.cells||[]).map(c=>c.cloud?box(w,c.h0,c.h1,c.ice?'#5aa9e6':'#8d99a6',c.cc>=80?.55:.35):'').join('')+(w.turb||[]).map(t=>{const h=(t.h0+t.h1)/2;return h<top?`<text x="${X(w.x)}" y="${Y(h)+5}" text-anchor="middle" font-size="${t.sev==='moderate'?17:13}" font-weight="700" fill="${t.sev==='moderate'?'#c2410c':'#d9a400'}">^</text>`:''}).join('')+(w.base!=null?box(w,w.base,w.base+top/40,'#6b7785',.8):'')+(w.ts?`<text x="${X(w.x)}" y="30" text-anchor="middle" font-size="16">⚡</text>`:'')).join('');
const temps=S.filter((w,n)=>n%4===1&&w.tAlt!=null).map(w=>`<text x="${X(w.x)}" y="${Y(at(w.x))+13}" text-anchor="middle" font-size="10" fill="#1558b0">${Math.round(w.tAlt)}°C</text>`).join('');
const F=S.filter(w=>w.fz!=null&&w.fz<=top),fz=F.length?`<polyline points="${F.map(w=>`${X(w.x).toFixed(1)},${Y(Math.max(0,w.fz)).toFixed(1)}`).join(' ')}" fill="none" stroke="#0b7285" stroke-width="2" stroke-dasharray="2 3"/><text x="686" y="${Y(F[F.length-1].fz)+12}" text-anchor="end" font-size="11" fill="#0b7285">0°C (freezing level)</text>`:'';
const mast=(obs||[]).map(o=>{const i=Math.round(o.x/nm*(q.length-1));return `<path d="M${X(o.x)} ${Y(Math.max(0,ft[i]||0))}V${Math.min(Y(o.top),Y(Math.max(0,ft[i]||0))-6)}" stroke="#c0392b" stroke-width="1.5"/><circle cx="${X(o.x)}" cy="${Math.min(Y(o.top),Y(Math.max(0,ft[i]||0))-6)}" r="2.5" fill="#c0392b"/>`}).join('');
return `<svg viewBox="0 0 700 282" width="100%" style="background:#fff" role="img" aria-label="Vertical profile">${air}<polygon points="50,260 ${g} 690,260" fill="#b08a5a"/>${mast}${[0,.25,.5,.75,1].map(k=>`<text x="${X(nm*k)}" y="276" font-size="11" text-anchor="middle">${Math.round(nm*k)} nm</text><text x="46" y="${Y(top*k)+4}" font-size="10" text-anchor="end">${Math.round(top*k)}</text>`).join('')}${ln(safe,'#c0392b',' stroke-dasharray="6 4"','Lowest safe',54)}${fz}${fly}${temps}${wps.map(([x,t])=>`<path d="M${X(x)} 260V20" stroke="#888" stroke-dasharray="2 4"/><text x="${X(x)}" y="14" font-size="10" text-anchor="middle">${t}</text>`).join('')}</svg>`}
const levels=(mc,ceil,dist,heli)=>{const east=mc<180,all=[];for(let f=east?30:40;f<=410;f+=20)all.push(f);all.push(...(east?[450,490]:[430,470]));
const cap=Math.max(heli?90:Math.min(ceil,dist/0.6),east?30:40);return all.filter(f=>f<=Math.min(cap,ceil))};
function legs(H,pts,times,level,tas){const out=[];let t=times;for(let k=0;k<pts.p.length-1;k++){const fl=typeof level==='function'?level(k):level,i=hourIndex(H[k].time,t),w=atFL(H[k],i,fl),w2=atFL(H[k+1],i,fl);if(!w||!w2)return null;
const u=[w,w2].map(x=>[x.spd*Math.sin(rad(x.dir)),x.spd*Math.cos(rad(x.dir))]),uu=(u[0][0]+u[1][0])/2,vv=(u[0][1]+u[1][1])/2;
const dir=deg(Math.atan2(uu,vv)),spd=Math.hypot(uu,vv),crs=course(pts.p[k],pts.p[k+1]),s=solve(tas,crs,dir,spd),nm=pts.x?pts.x[k+1]-pts.x[k]:pts.nm/(pts.p.length-1),min=s.gs>20?nm/s.gs*60:Infinity;
out.push({fl,dir,spd,crs,nm,min,t:(w.t+w2.t)/2,cc:Math.max(w.cc,w2.cc),...s});t=new Date(+t+(isFinite(min)?min:0)*6e4)}return out}
const hourIndex=(times,d)=>{const k=times.indexOf(new Date(+d+18e5).toISOString().slice(0,13)+':00');return k<0?times.length-1:k};
const icing=l=>l.cc>=50&&l.t<=0&&l.t>=-20;
function rank(H,pts,dep,ac,tas,fls){return fls.map(fl=>{const L=legs(H,pts,dep,fl,tas);if(!L)return null;const min=L.reduce((s,l)=>s+l.min,0),low=ac.heli?0:Math.max(0,ac.fl-fl)/20*0.02,ice=L.some(icing);
return {fl,L,min,ice,score:min*(1+low+(ice?0.1:0))}}).filter(Boolean).sort((a,b)=>a.score-b.score)}
// Level plan: the route is cut into parts; each part keeps its fixed level or gets the cheapest candidate.
function levelCuts(mine,other,total,gap=80){const b=[0];for(const x of [...mine].sort((a,c)=>a-c))if(x<total-1&&x-b[b.length-1]>1)b.push(x);
for(const x of other)if(total-x>=gap&&b.every(y=>Math.abs(x-y)>=gap))b.push(x);return b.sort((a,c)=>a-c)}
const legXs=(cuts,n,total)=>[...cuts,total,...[...Array(n-1)].map((_,k)=>total*(k+1)/n).filter(x=>[...cuts,total].every(c=>Math.abs(c-x)>5))].sort((a,c)=>a-c);
const flAt=(segs,x)=>(segs.find(s=>x<s.x1)||segs[segs.length-1]).fl;
// cost = minutes (with penalties) of flying part s at level f; a level change must save more than three minutes.
function planLevels(segs,cost){let prev=null;return segs.map(s=>{let fl=s.fl;if(fl==null){let best=Infinity;fl=s.cands[0];for(const f of s.cands){const c=cost(f,s)+(prev!=null&&f!==prev?3:0);if(c<best){best=c;fl=f}}}prev=fl;return {...s,fl}})}
function vfrLevels(mc,floor,ceil,heli){const all=heli?[500,1000,1500,2000,2500,3000]:[1500,2500];for(let f=mc<180?3500:4500;f<=14500;f+=2000)all.push(f);return all.filter(f=>f>=floor&&f<=ceil).slice(0,heli?5:4).map(f=>f/100)}
const vfrState=(vis,base)=>vis==null?null:vis<5000||(base!=null&&base<1500)?['Below VFR','#ff5a50']:vis<8000||(base!=null&&base<2500)?['Marginal','#ffe14d']:['VFR','#3ecf6a'];
function fuel(burn,trip,alt,vfr,heli){const res=heli?(vfr?20:30):(vfr?30:45),kg=m=>Math.round(burn*m/60),r={taxi:kg(5),trip:kg(trip),cont:kg(trip*0.05),alt:kg(alt),res:kg(res),resMin:res};r.total=r.taxi+r.trip+r.cont+r.alt+r.res;return r}
function extendRoute(SR,vors,A,B){
const fix=SR.fix.slice(),from=fix.length?fix[fix.length-1].p:A,D=gc(from,B).nm;if(D<=350)return SR;
const line=along([from,B],Math.ceil(D/20)+1),n=Math.round(D/250),used=new Set(fix.map(f=>f.id));let prev=from,at=0,added=0;
for(let k=1;k<n;k++){const want=D*k/n;let best=null;
for(const v of vors){const p=[v[1],v[2]];if(used.has(v[0])||Math.abs(p[0]-from[0])>90||gc(from,p).nm>D)continue;
let off=1e9,x=0;for(const q of line){if(Math.abs(q.p[0]-p[0])*60>60)continue;const d=gc(q.p,p).nm;if(d<off){off=d;x=q.x}}
if(off<=60&&Math.abs(x-want)<=110&&x>at+60&&D-x>60){const s=Math.abs(x-want)+2*off;if(!best||s<best.s)best={s,x,p,id:v[0]}}}
if(best){fix.push({id:best.id,p:best.p,awy:'DCT',leg:gc(prev,best.p).nm,vor:1});used.add(best.id);prev=best.p;at=best.x;added++}}
if(!added)return SR;
const last=gc(prev,B).nm,nm=fix.reduce((s,f)=>s+f.leg,0)+last,str=[];fix.forEach((f,i)=>{if(f.vor)str.push('DCT',f.id);else if(!(fix[i+1]&&!fix[i+1].vor&&fix[i+1].awy===f.awy))str.push(f.awy,f.id)});
return {...SR,fix,nm,last,str:str.join(' ')+' DCT',added,egypt:SR.fix.length?SR.fix[SR.fix.length-1].id:null}}
const chartXY=p=>[400+p[1]*11.43,1325-655.1*Math.asinh(Math.tan(p[0]*Math.PI/180))];
const onChart=pts=>pts.every(p=>p[1]>-34&&p[1]<69&&p[0]>-35&&p[0]<72);
function sigwxSvg(src,line,marks){const xy=p=>chartXY(p).map(v=>v.toFixed(1)).join(','),pl=line.map(xy).join(' '),C=line.map(chartXY),xs=C.map(c=>c[0]),ys=C.map(c=>c[1]),vw=Math.min(1426,Math.max(420,Math.max(...xs)-Math.min(...xs)+200,(Math.max(...ys)-Math.min(...ys)+200)*.8)),vh=vw*1.2,vx=Math.max(0,Math.min(1426-vw,(Math.min(...xs)+Math.max(...xs)-vw)/2)),vy=Math.max(0,Math.min(1897-vh,(Math.min(...ys)+Math.max(...ys)-vh)/2)),K=Math.max(.6,vw/800),
lab=([p,t],big)=>{const [x,y]=chartXY(p);return `<circle cx="${x}" cy="${y}" r="${(big?8:5)*K}" fill="#d6006c"/><text x="${x+9}" y="${y-5}" font-size="${(big?26:18)*K}" font-weight="700" fill="#d6006c" stroke="#fff" stroke-width="${4*K}" paint-order="stroke">${t}</text>`};
return `<svg class="chart" viewBox="${vx.toFixed(0)} ${vy.toFixed(0)} ${vw.toFixed(0)} ${vh.toFixed(0)}" style="width:100%;background:#fff" role="img" aria-label="Significant weather chart with route"><image href="${src}" width="1426" height="1897"/><polyline points="${pl}" fill="none" stroke="#fff" stroke-width="${10*K}"/><polyline points="${pl}" fill="none" stroke="#d6006c" stroke-width="${5*K}"/>${marks.filter((m,i)=>{if(m[2])return true;const [x,y]=chartXY(m[0]);const near=q=>{const [a,b]=chartXY(q[0]);return Math.hypot(a-x,b-y)<34*K};return !marks.some((q,j)=>j!==i&&(q[2]||j<i)&&near(q))}).map(m=>lab(m,m[2])).join('')}</svg>`}
function bad(k){let m;
if(m=k.match(/^(?:\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?KT$/))return +m[1]>=20||+m[2]>=25;
if(/^\d{4}$/.test(k))return +k<5000;
if(m=k.match(/^(?:BKN|OVC)(\d{3})/))return +m[1]<15||/CB|TCU/.test(k);
return /(CB|TCU)$/.test(k)||/^VV\d/.test(k)||/^[-+]?(VC)?(MI|PR|BC|DR|BL|SH|TS|FZ)?(TS|DZ|RA|SN|SG|PL|GR|GS|BR|FG|FU|VA|DU|SA|HZ|SQ|FC|SS|DS)+$/.test(k)}
const flagged=t=>t.split(/\s+/).filter(bad);
function tafTime(s,when){const d=+s.slice(0,2),h=+s.slice(2,4),mi=+s.slice(4,6)||0;
return [-1,0,1].map(o=>Date.UTC(when.getUTCFullYear(),when.getUTCMonth()+o,d,h,mi)).sort((a,b)=>Math.abs(a-when)-Math.abs(b-when))[0]}
function tafAt(taf,when){const T=taf.replace(/=\s*$/,'').trim().split(/\s+/),i=T.findIndex(k=>/^\d{4}\/\d{4}$/.test(k));if(i<0)return null;
const [a,b]=T[i].split('/');if(when<tafTime(a,when)||when>tafTime(b,when))return null;
let base=[],extra=[],cur={type:'base',k:[]};const G=[cur];
for(let j=i+1;j<T.length;j++){const k=T[j];let m;
if(m=k.match(/^FM(\d{6})$/))G.push(cur={type:'FM',at:m[1],k:[]});
else if(k==='BECMG'||k==='TEMPO'&&!(cur.type==='PROB'&&!cur.k.length&&!cur.win)||/^PROB\d\d$/.test(k))G.push(cur={type:/^PROB/.test(k)?'PROB':k,tag:k,k:[]});
else if(k==='TEMPO')cur.tag+=' TEMPO';
else if(/^\d{4}\/\d{4}$/.test(k)&&!cur.win)cur.win=k.split('/');else cur.k.push(k)}
for(const g of G){if(g.type==='base')base=g.k;
else if(g.type==='FM'){if(when>=tafTime(g.at,when)){base=g.k;extra=[]}}
else if(g.win){const s=tafTime(g.win[0],when),e=tafTime(g.win[1],when);
if(g.type==='BECMG'){if(when>=e)extra.push(['after change',g.k]);else if(when>=s)extra.push(['changing now',g.k])}else if(when>=s&&when<=e)extra.push([g.tag,g.k])}}
return [['prevailing',base],...extra].map(([l,k])=>[l,k.join(' ')])}
function inPoly(p,poly){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.lat>p[0])!==(b.lat>p[0])&&p[1]<(b.lon-a.lon)*(p[0]-a.lat)/(b.lat-a.lat)+a.lon)c=!c}return c}
const sigmetsOnRoute=(list,pts,dep,eta)=>list.filter(s=>s.c&&s.c.length>2&&s.to*1000>=dep&&s.from*1000<=eta&&pts.some(p=>inPoly(p,s.c)));