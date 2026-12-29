// Day look from sunrise to sunset at Cairo, night look the rest of the time.
const isDay=(ms,lat=30.11,lon=31.4)=>{const R=Math.PI/180,n=(ms-Date.UTC(new Date(ms).getUTCFullYear(),0,0))/864e5,B=2*Math.PI*(n-81)/364,
 eot=9.87*Math.sin(2*B)-7.53*Math.cos(B)-1.5*Math.sin(B),dec=-23.44*R*Math.cos(2*Math.PI*(n+10)/365),
 H=Math.acos((Math.sin(-.833*R)-Math.sin(lat*R)*Math.sin(dec))/(Math.cos(lat*R)*Math.cos(dec)))/R,
 h=(((ms/36e5+lon/15+eot/60)%24)+24)%24;return Math.abs(h-12)<H/15};
if(typeof module!=='undefined')module.exports=isDay;
else{window.isDayNow=()=>isDay(Date.now());const set=()=>document.documentElement.classList.toggle('day',isDay(Date.now()));set();setInterval(set,6e4)}
