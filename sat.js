// Weather satellite pictures (EUMETSAT open WMS). Same file on the home page and the flight folder.
(()=>{const box=document.createElement('div');box.className='box';box.id='satbox';
const sel=(a)=>a.map(([v,t])=>`<option value="${v}">${t}</option>`).join('');
box.innerHTML=`<h3>Satellite images / صور القمر الصناعي</h3>
<select>${sel([['mtg_fd:rgb_geocolour','Colour / ملونة'],['mtg_fd:ir105_hrfi','Infrared (cloud tops) / حرارية'],['mtg_fd:rgb_fog','Fog and low cloud, night only / الضباب ليلاً'],['mtg_fd:rgb_dust','Dust / الأتربة'],['mtg_fd:rgb_geocolour,mtg_fd:li_afa','Lightning seen by satellite / البرق المرصود'],['mtg_fd:rgb_geocolour,msg_fes:h60b','Rain estimated by satellite / المطر من القمر الصناعي'],['msg_fes:cth','Cloud top height / ارتفاع قمم السحب']])}</select>
<select>${sel([['22,20,40,33.5','Egypt / مصر'],['10,12,62,44','Middle East / الشرق الأوسط'],['-12,22,44,58','Europe and Mediterranean / أوروبا والمتوسط']])}</select>
<button type="button">Refresh / تحديث</button>
<div style="position:relative;margin-top:8px;direction:ltr"><img alt="satellite image" loading="lazy" style="width:100%;border-radius:8px;display:block"><svg style="position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none"></svg></div>
<p><small dir="ltr">© EUMETSAT. Latest picture, usually 20–40 minutes old. Lines show coasts and borders. <b></b></small></p>`;
const [layer,area]=box.querySelectorAll('select'),img=box.querySelector('img');
const url=(l,a)=>{const [w,s,e,n]=a.split(',').map(Number);
 return 'https://view.eumetsat.int/geoserver/wms?service=WMS&version=1.3.0&request=GetMap&styles=&crs=CRS:84&format=image/jpeg&layers='+l+',backgrounds:ne_10m_coastline,backgrounds:ne_boundary_lines_land&bbox='+a+'&width=1000&height='+Math.round(1000*(n-s)/(e-w))+'&t='+Math.floor(Date.now()/6e5)};
let route=null;const g=box.querySelector('svg');
const note=box.querySelector('small b');
const show=()=>{note.textContent=layer.value==='mtg_fd:rgb_fog'&&window.isDayNow?.()?'The fog picture does not work in daylight: use Colour. / صورة الضباب لا تعمل نهاراً: استخدم الملونة.':'';const bb=area.value,[w,south,e,n]=bb.split(',').map(Number),H=Math.round(1000*(n-south)/(e-w));img.src=url(layer.value,bb);
 g.setAttribute('viewBox',`0 0 1000 ${H}`);if(!route){g.innerHTML='';return}
 const p=route.path.map(([a,o])=>[(o-w)/(e-w)*1000,(n-a)/(n-south)*H]),line=p.map(q=>q.map(Math.round).join(',')).join(' '),
  end=([x,y],t)=>`<circle cx="${x}" cy="${y}" r="7" fill="#d6006c" stroke="#fff" stroke-width="3"/><text x="${x}" y="${y-14}" font-size="24" font-weight="700" text-anchor="middle" fill="#000" stroke="#fff" stroke-width="5" paint-order="stroke">${t}</text>`;
 g.innerHTML=`<polyline points="${line}" fill="none" stroke="#fff" stroke-width="8" opacity=".8"/><polyline points="${line}" fill="none" stroke="#d6006c" stroke-width="4"/>`+end(p[0],route.A)+end(p[p.length-1],route.B)};
// the box around the route with a margin, kept between wide and square so the picture stays readable
const fit=path=>{const la=path.map(p=>p[0]),lo=path.map(p=>p[1]);let s=Math.min(...la),n=Math.max(...la),w=Math.min(...lo),e=Math.max(...lo);
 let x=Math.max((e-w)*1.3,5),y=Math.max((n-s)*1.3,3.5);x=Math.max(x,y);y=Math.max(y,x*.6);
 const cx=(w+e)/2,cy=(s+n)/2;return [cx-x/2,cy-y/2,cx+x/2,cy+y/2].map(v=>v.toFixed(2)).join()};
const home=document.getElementById('homewindy');
// the flight folder hands its route to the Windy map; take the same points
const windy=window.windySetup;
if(windy)window.windySetup=(key,path,A,B)=>{windy(key,path,A,B);if(key!=='low'||!A)return;route={path,A,B};
 const o=area.querySelector('[data-route]')||area.appendChild(Object.assign(document.createElement('option'),{textContent:'My route / خط السير'}));
 o.dataset.route=1;o.value=fit(path);area.value=o.value;
 // flight folder: the picture belongs inside the briefing, not under the empty form
 if(!home)[...document.querySelectorAll('#pack h2.sec')].find(h=>h.textContent.startsWith('02'))?.after(box);show()};
// at night the colour picture hides fog, so the home page starts with the fog picture
if(home&&window.isDayNow&&!window.isDayNow())layer.value='mtg_fd:rgb_fog';
layer.onchange=area.onchange=box.querySelector('button').onclick=show;
if(home){home.after(box);show()}
else{box.className='';box.querySelector('p small').append(' The picture shows the weather now, not at your flight time. / الصورة للطقس الآن وليس وقت رحلتك.')}})();
