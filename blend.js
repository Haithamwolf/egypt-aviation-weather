// Route forecast from all sources: the main model's hazards, how many other models agree, and official reports near the track.
const BLEND_MODELS='ecmwf_ifs025,gfs_seamless,icon_seamless,gem_seamless,meteofrance_seamless';
// one point of an Open-Meteo multi-model answer, hour i -> a reading per model (null where a model has no value)
const modelsAt=(h,i)=>BLEND_MODELS.split(',').map(m=>({code:h[`weather_code_${m}`]?.[i]??null,rain:h[`precipitation_${m}`]?.[i]??null,gust:h[`wind_gusts_10m_${m}`]?.[i]??null}));
function blend(base,models,stations,low){
 const list=[...base.list];let red=base.colour==='#d32f2f';
 for(const [name,key,limit,surface] of [['thunderstorm','code',95],['rain','rain',.2],['strong surface gusts','gust',30,true]]){
  if(surface&&!low)continue;
  const v=models.map(m=>m[key]).filter(x=>x!=null),k=v.filter(x=>x>=limit).length,at=list.indexOf(name);
  if(!v.length||at<0&&!k)continue;
  const text=`${name} (${k} of ${v.length} models)`;if(at<0)list.push(text);else list[at]=text;
  if(key==='code'&&k*2>=v.length)red=true}
 for(const s of stations)if(s.tokens.length){list.push(`${s.id} reports ${s.tokens.join(' ')}`);if(s.tokens.some(t=>/TS|CB$/.test(t)))red=true}
 return {list,colour:red?'#d32f2f':list.length?'#f59f00':'#2f9e44'}}
// airports [id,lat,lon] within max nm of the track (samples {x,p}): how far along and how far off, in track order
const nearStations=(airports,track,nm,max)=>airports.flatMap(a=>{let off=Infinity,x=0;for(const s of track){const d=nm([a[1],a[2]],s.p);if(d<off){off=d;x=s.x}}return off<=max?[{id:a[0],x,off}]:[]}).sort((a,b)=>a.x-b.x);
if(typeof module!=='undefined')module.exports={blend,modelsAt,nearStations,BLEND_MODELS};
