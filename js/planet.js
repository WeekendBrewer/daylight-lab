/* Inverse solar geometry. All durations in minutes, angles in degrees. */
(function(root){
'use strict';
const D=root.Daylight||(typeof require==='function'?require('./solar.js'):null), R=Math.PI/180;
const cos=m=>Math.cos(m*Math.PI/1440);
function solsticeInverse(s,w,lat,mode='tilt',knownTilt=23.44){
 if(![s,w,lat,knownTilt].every(Number.isFinite)||Math.abs(lat)>90||knownTilt<0||knownTilt>90||s<=0||s>=1440||w<=0||w>=1440||s<w) throw Error('Use two unsaturated daylight durations (0–1440 minutes), summer no shorter than winter.');
 const delta=(cos(w)-cos(s))/2;
 const divisor=Math.tan(Math.abs(mode==='latitude'?knownTilt:lat)*R);
 if(Math.abs(divisor)<1e-7) throw Error('The equator or zero tilt makes this inverse calculation indeterminate.');
 if(mode==='latitude'&&knownTilt>=90 || mode==='tilt'&&Math.abs(lat)>=90) throw Error('This closed-form inverse requires a non-polar geometry.');
 const answer=Math.atan(delta/divisor)/R;
 return answer;
}
function predict(date,latitude,tilt,longitude=0,threshold=-.833){
 return D.daylightLength(latitude,D.dateGeometry(date,tilt,longitude).declination,threshold);
}
function parseObservations(text){
 const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/); if(lines.length>5002) throw Error('Maximum 5,000 observations.');
 const out=[]; let header=null;
 function cells(line){return (line.match(/(?:"(?:[^"]|"")*"|[^,]*)(?:,|$)/g)||[]).filter((v,i,a)=>v!==''||i<a.length-1).map(v=>v.replace(/,$/,'').trim().replace(/^"|"$/g,'').replace(/""/g,'"'));}
 function clock(s){const m=/^(\d{1,2}):(\d{2})$/.exec(s); if(!m||+m[1]>23||+m[2]>59)throw Error('Use HH:MM in 24-hour time.');return +m[1]*60+ +m[2];}
 lines.forEach((line,i)=>{if(!line.trim()||line.trim().startsWith('#'))return;const c=cells(line);if(c[0].toLowerCase()==='date'){header=c.map(x=>x.toLowerCase());return;}
 try{const date=c[0];D.dayIndex(date); let minutes;
 if(header&&header.includes('daylight_minutes')){const value=c[header.indexOf('daylight_minutes')];if(value===undefined||value==='')throw Error('Missing daylight duration.');minutes=Number(value);}
 else if(c.length===2&&c[1]!=='')minutes=Number(c[1]);else if(c.length===3){const rise=clock(c[1]),set=clock(c[2]);if(rise===set)throw Error('Equal clock times are ambiguous; use 0 or 1440 minutes explicitly.');minutes=(set-rise+1440)%1440;}else throw Error('Use date,daylight_minutes or date,sunrise,sunset.');
 if(!Number.isFinite(minutes)||minutes<0||minutes>1440||(!c[1]&&!(header&&header.includes('daylight_minutes'))))throw Error('Duration must be 0–1440 minutes.');
 out.push({date,minutes});}catch(e){throw Error(`Line ${i+1}: ${e.message}`);}});
 if(out.length<3)throw Error('Enter at least three observations from different seasons.');
 if(new Set(out.map(o=>o.date)).size<3)throw Error('Use at least three distinct dates.');return out;
}
function fit(observations,latitude,longitude=0,threshold=-.833,timing=1){
 if(!Number.isFinite(latitude)||Math.abs(latitude)>90||!Number.isFinite(longitude)||Math.abs(longitude)>180||!Number.isFinite(timing)||timing<0)throw Error('Invalid location or timing error.');
 // Precompute apparent ecliptic longitude. The small tilt-dependent solar-noon shift is ignored in inverse regression.
 const obs=observations.map(o=>({...o,lambda:D.dateGeometry(o.date,23.44,longitude).longitude*R}));
 const error=tilt=>{const st=Math.sin(tilt*R);return obs.reduce((sum,o)=>{const dec=Math.asin(Math.max(-1,Math.min(1,st*Math.sin(o.lambda))))/R;const diff=D.daylightLength(latitude,dec,threshold)-o.minutes;return sum+diff*diff;},0)/obs.length;};
 let best=0,min=Infinity;const profile=[];
 for(let t=0;t<=90;t+=.25){const e=error(t);profile.push({tilt:t,rmse:Math.sqrt(e)});if(e<min){best=t;min=e;}}
 let lo=Math.max(0,best-.25),hi=Math.min(90,best+.25);
 for(let i=0;i<35;i++){const x=(2*lo+hi)/3,y=(lo+2*hi)/3;if(error(x)<=error(y))hi=y;else lo=x;}
 const candidate=(lo+hi)/2;if(error(candidate)<min){best=candidate;min=error(candidate);}
 const rmse=Math.sqrt(min),tolerance=Math.max(timing,.001),limit=rmse+tolerance;
 // Error-sensitivity envelope, not a statistical confidence interval.
 const compatible=profile.filter(p=>p.rmse<=limit).map(p=>p.tilt).concat(best);
 const refine=(outside,inside)=>{if(outside<0||outside>90)return inside;for(let i=0;i<20;i++){const middle=(outside+inside)/2;if(Math.sqrt(error(middle))<=limit)inside=middle;else outside=middle;}return inside;};
 const a=Math.min(...compatible),b=Math.max(...compatible);
 return {tilt:best,rmse,low:refine(a-.25,a),high:refine(b+.25,b),profile,n:obs.length,weak: b-a>8||Math.abs(latitude)<1||obs.every(o=>o.minutes===0||o.minutes===1440)};
}
const api={solsticeInverse,predict,parseObservations,fit};root.DaylightPlanet=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
