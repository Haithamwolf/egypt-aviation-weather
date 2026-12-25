// Weather satellite pictures (EUMETSAT open WMS). Same file on the home page and the flight folder.
(()=>{const box=document.createElement('div');box.className='box';box.id='satbox';
const sel=(a)=>a.map(([v,t])=>`<option value="${v}">${t}</option>`).join('');
box.innerHTML=`<h3>Satellite images / صور القمر الصناعي</h3>
<select>${sel([['mtg_fd:rgb_geocolour','Colour / ملونة'],['mtg_fd:ir105_hrfi','Infrared (cloud tops) / حرارية'],['mtg_fd:rgb_fog','Fog and low cloud / الضباب والسحب المنخفضة'],['mtg_fd:rgb_dust','Dust / الأتربة']])}</select>
<select>${sel([['22,20,40,33.5','Egypt / مصر'],['10,12,62,44','Middle East / الشرق الأوسط'],['-12,22,44,58','Europe and Mediterranean / أوروبا والمتوسط']])}</select>
<button type="button">Refresh / تحديث</button>
<img alt="satellite image" loading="lazy" style="width:100%;border-radius:8px;display:block;margin-top:8px">
<p><small dir="ltr">© EUMETSAT. Latest picture, usually 20–40 minutes old. Lines show coasts and borders.</small></p>`;
const [layer,area]=box.querySelectorAll('select'),img=box.querySelector('img');
const url=(l,a)=>{const [w,s,e,n]=a.split(',').map(Number);
 return 'https://view.eumetsat.int/geoserver/wms?service=WMS&version=1.3.0&request=GetMap&styles=&crs=CRS:84&format=image/jpeg&layers='+l+',backgrounds:ne_10m_coastline,backgrounds:ne_boundary_lines_land&bbox='+a+'&width=1000&height='+Math.round(1000*(n-s)/(e-w))+'&t='+Math.floor(Date.now()/6e5)};
const show=()=>{img.src=url(layer.value,area.value)};
layer.onchange=area.onchange=box.querySelector('button').onclick=show;
const after=document.getElementById('homewindy')||document.getElementById('out');
after?after.after(box):document.body.append(box);show()})();
