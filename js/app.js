/* The Daylight Lab. A buildless, offline-first daylight policy explorer. */
(function () {
  'use strict';
  const D=window.Daylight, M=window.DaylightMetrics;
  if(!D || !M || !window.DAYLIGHT_CITIES) return;
  const $=id=>document.getElementById(id);
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const mod=(n,m)=>((n%m)+m)%m;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const C={night:'#15283f',day:'#ecc269',twilight:'#87959f',gain:'#79b89b',loss:'#ce8069',ink:'#183633',muted:'#677770',line:'#d9dfd5',paper:'#fbfaf6',work:'#476b72'};
  const labels={standard:'Standard time all year',observed:'Local seasonal rules',daylight:'DST all year (+1 hour)',custom:'Custom clock offset'};
  const shortLabels={standard:'Standard',observed:'Local rules',daylight:'Year-round DST',custom:'Custom'};
  const monthNames=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const tabs=['atlas','clock','map','simulator','compare','planet'];
  const STORAGE='daylight-lab-v1';
  const freshState=()=>({v:1,city:'orlando',date:'2026-06-21',baseline:'standard',policy:'observed',shift:60,
    tab:'atlas',tilt:null,time24:false,twilight:true,routine:true,metric:'evening',compare:['orlando','boston','seattle','phoenix','anchorage'],
    schedule:{...M.defaults},customCities:[]});
  let cities=Array.from(window.DAYLIGHT_CITIES), state=freshState(), playing=null, renderFrame=0, saveTimer=0;
  let mapView={x:0,y:0,w:1000,h:510}, mapDragging=false, mapGeometry='', annualKey='', annualPair=null, atlasDrag=null;
  const summaryCache=new Map();
  function validateState(input){
    const clean=freshState(); if(!input || typeof input!=='object') return clean;
    if(Array.isArray(input.customCities)) clean.customCities=input.customCities.filter(c=>c && typeof c.id==='string' && c.id.startsWith('custom-') &&
      typeof c.name==='string' && c.name.length<=40 && Number.isFinite(c.lat) && Math.abs(c.lat)<=90 && Number.isFinite(c.lon) && Math.abs(c.lon)<=180 &&
      Number.isFinite(c.standardOffset) && c.standardOffset>=-720 && c.standardOffset<=840 && typeof c.zone==='string' && c.zone.length<100).slice(0,30).map(c=>({
        id:c.id.slice(0,60),name:c.name,region:'Custom location',country:'Custom',lat:c.lat,lon:c.lon,zone:c.zone,standardOffset:c.standardOffset}));
    const ids=new Set([...window.DAYLIGHT_CITIES,...clean.customCities].map(c=>c.id));
    if(ids.has(input.city)) clean.city=input.city;
    if(typeof input.date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(input.date) && input.date>='2000-01-01' && input.date<='2100-12-31'){
      const dt=new Date(input.date+'T12:00:00Z'); if(!isNaN(dt) && dt.toISOString().slice(0,10)===input.date) clean.date=input.date;
    }
    if(['standard','observed','daylight'].includes(input.baseline)) clean.baseline=input.baseline;
    if(Object.hasOwn(labels,input.policy)) clean.policy=input.policy;
    if(Number.isFinite(input.shift)) clean.shift=Math.round(clamp(input.shift,-120,120)/15)*15;
    if(tabs.includes(input.tab)) clean.tab=input.tab;
    if(Number.isFinite(input.tilt)) clean.tilt=clamp(input.tilt,0,90);
    if(['evening','morning','waking','sunset','duration'].includes(input.metric)) clean.metric=input.metric;
    for(const k of ['time24','twilight','routine']) if(typeof input[k]==='boolean') clean[k]=input[k];
    if(Array.isArray(input.compare)){const arr=[...new Set(input.compare.filter(id=>ids.has(id)))].slice(0,8);if(arr.length) clean.compare=arr;}
    if(input.schedule && typeof input.schedule==='object'){
      for(const k of ['wake','sleep','workStart','workEnd','weekendWake','weekendSleep']) if(Number.isFinite(input.schedule[k])) clean.schedule[k]=Math.round(clamp(input.schedule[k],0,1439));
      for(const k of ['morningWeight','eveningWeight']) if(Number.isFinite(input.schedule[k])) clean.schedule[k]=clamp(input.schedule[k],0,3);
      if(typeof input.schedule.weekendEnabled==='boolean') clean.schedule.weekendEnabled=input.schedule.weekendEnabled;
      if(clean.schedule.wake===clean.schedule.sleep || (clean.schedule.weekendEnabled && clean.schedule.weekendWake===clean.schedule.weekendSleep) || clean.schedule.workStart===clean.schedule.workEnd) clean.schedule={...M.defaults};
    }
    return clean;
  }
  function hydrate(){
    let candidate=null;
    if(location.hash.startsWith('#view=')){
      try{candidate=JSON.parse(decodeURIComponent(location.hash.slice(6)));}catch(_){notify('The shared view could not be read. The starting view is shown.');}
    } else {try{candidate=JSON.parse(localStorage.getItem(STORAGE));}catch(_){} }
    state=validateState(candidate);cities=[...window.DAYLIGHT_CITIES,...state.customCities];
  }
  function save(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>{try{localStorage.setItem(STORAGE,JSON.stringify(state));}catch(_){}},350);}
  function notify(message){const el=$('status');if(el){el.textContent=message;el.classList.add('is-visible');clearTimeout(el._timer);el._timer=setTimeout(()=>el.classList.remove('is-visible'),4500);}}
  function city(){return cities.find(c=>c.id===state.city)||cities[0];}
  function year(){return Number(state.date.slice(0,4));}
  function policyName(policy){return policy==='custom'?`${state.shift>=0?'+':''}${state.shift} minutes from standard`:labels[policy];}
  function fmtTime(n, adjacent=true){
    if(n===null || !Number.isFinite(n)) return 'No crossing';
    const rounded=Math.round(n), day=Math.floor(rounded/1440), t=mod(rounded,1440), h=Math.floor(t/60), m=t%60;
    const value=state.time24?`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`:`${h%12||12}:${String(m).padStart(2,'0')} ${h<12?'am':'pm'}`;
    return value+(adjacent && day!==0?` (${day>0?'+':''}${day}d)`:'');
  }
  function hourLabel(h){return state.time24?`${String(h).padStart(2,'0')}:00`:h===0||h===24?'12a':h===12?'12p':h<12?`${h}a`:`${h-12}p`;}
  function duration(n){const m=Math.round(Math.max(0,n));return `${Math.floor(m/60)}h ${m%60}m`;}
  function signedMinutes(n){const x=Math.round(n);return `${x>0?'+':x<0?'−':''}${Math.abs(x)} min`;}
  function hours(n,signed=false){const v=Math.abs(n/60)<0.05?0:n/60;return `${signed&&v>0?'+':v<0?'−':''}${Math.abs(v).toLocaleString('en-US',{maximumFractionDigits:1,minimumFractionDigits:1})} h`;}
  function deltaClass(n){return n>0.05?'positive':n<-.05?'negative':'neutral';}
  function offsetLabel(n){return `UTC${n>=0?'+':'−'}${String(Math.floor(Math.abs(n)/60)).padStart(2,'0')}:${String(Math.abs(n)%60).padStart(2,'0')}`;}
  function dateLabel(iso,short=false){return new Intl.DateTimeFormat('en-US',{month:short?'short':'long',day:'numeric',year:short?undefined:'numeric',timeZone:'UTC'}).format(new Date(iso+'T12:00:00Z'));}
  function solar(location,policy,iso=state.date){return D.solarDay(location,iso,policy,state.shift);}
  function annuals(location=city()){
    const key=[location.id,location.lat,location.lon,location.zone,location.standardOffset,year(),state.baseline,state.policy,state.shift,state.tilt].join('|');
    if(key===annualKey && annualPair) return annualPair;
    annualKey=key;annualPair={a:D.annual(location,year(),state.baseline,state.shift),b:D.annual(location,year(),state.policy,state.shift)};
    return annualPair;
  }
  function getSummary(location=city()){
    const key=[location.id,location.lat,location.lon,location.zone,location.standardOffset,year(),state.baseline,state.policy,state.shift,state.tilt,JSON.stringify(state.schedule)].join('|');
    if(summaryCache.has(key)) return summaryCache.get(key);
    const {a,b}=annuals(location), result=M.compare(a,b,state.schedule);
    if(summaryCache.size>50) summaryCache.clear();summaryCache.set(key,result);return result;
  }
  function svg(w,h,body,title,extra=''){return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}" ${extra}><title>${esc(title)}</title>${body}</svg>`;}
  function line(x1,y1,x2,y2,color,width=1,extra=''){return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" ${extra}/>`;}
  function text(x,y,s,extra=''){return `<text x="${x}" y="${y}" ${extra}>${esc(s)}</text>`;}
  function rect(x,y,w,h,fill,extra=''){return `<rect x="${x}" y="${y}" width="${Math.max(0,w)}" height="${Math.max(0,h)}" fill="${fill}" ${extra}/>`;}
  function legend(items){return items.map(([name,color])=>`<span class="legend-item"><span class="legend-swatch" style="background:${color}"></span>${esc(name)}</span>`).join('');}
  function tooltip(content,event){const el=$('chart-tooltip');el.innerHTML=content;el.hidden=false;const r=event.currentTarget?.getBoundingClientRect?.();const x=event.clientX||r?.left||20,y=event.clientY||r?.top||20;el.style.left=`${Math.max(8,Math.min(innerWidth-300,x+15))}px`;el.style.top=`${Math.max(8,Math.min(innerHeight-190,y+15))}px`;}
  function hideTooltip(){$('chart-tooltip').hidden=true;}
  function populateLocations(){
    const grouped=[['United States',cities.filter(c=>c.country==='United States')],['Around the world',cities.filter(c=>c.country!=='United States' && c.country!=='Custom')],['Your locations',cities.filter(c=>c.country==='Custom')]];
    const opts=grouped.filter(g=>g[1].length).map(([name,cs])=>`<optgroup label="${esc(name)}">${cs.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}${c.region&&c.country==='United States'?`, ${esc(c.region)}`:''}</option>`).join('')}</optgroup>`).join('');
    $('location-select').innerHTML=opts;$('comparison-add-select').innerHTML=opts;$('location-select').value=state.city;
  }
  function syncControls(){
    $('location-select').value=state.city;$('date-input').value=state.date;$('baseline-select').value=state.baseline;$('policy-select').value=state.policy;
    $('custom-shift-field').hidden=state.policy!=='custom';$('custom-shift').value=state.shift;$('custom-shift-value').textContent=`${state.shift>=0?'+':''}${state.shift} minutes`;
    $('year-slider').max=D.daysInYear(year())-1;$('year-slider').value=D.dayIndex(state.date);$('year-slider').setAttribute('aria-valuetext',dateLabel(state.date));
    $('selected-date-label').textContent=dateLabel(state.date);$('time-format-button').textContent=state.time24?'24-hour clock':'12-hour clock';
    $('show-twilight').checked=state.twilight;$('show-routine').checked=state.routine;$('map-metric').value=state.metric;
    document.querySelectorAll('[data-preset]').forEach(b=>b.classList.toggle('is-active',({march:'03-20',june:'06-21',september:'09-22',december:'12-21'})[b.dataset.preset]===state.date.slice(5)));
    for(const tab of tabs){const active=tab===state.tab;$('tab-'+tab).setAttribute('aria-selected',String(active));$('tab-'+tab).tabIndex=active?0:-1;$('panel-'+tab).hidden=!active;}
  }
  function syncSchedule(){
    const fields={'wake-time':'wake','sleep-time':'sleep','work-start':'workStart','work-end':'workEnd','weekend-wake':'weekendWake','weekend-sleep':'weekendSleep'};
    for(const [id,k] of Object.entries(fields)){const n=state.schedule[k];$(id).value=`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;}
    $('weekend-enabled').checked=state.schedule.weekendEnabled;
    $('weekend-wake').disabled=!state.schedule.weekendEnabled;$('weekend-sleep').disabled=!state.schedule.weekendEnabled;
    $('morning-weight').value=state.schedule.morningWeight;$('evening-weight').value=state.schedule.eveningWeight;
    $('morning-weight-value').textContent=state.schedule.morningWeight+'×';$('evening-weight-value').textContent=state.schedule.eveningWeight+'×';
  }
  function dailyWindow(day,key){const r=M.routine(state.schedule,false);return M.total(D.intersectIntervals(day.dayIntervals,key==='waking'?r.awake:r[key]));}
  function renderHeader(a,b){
    const loc=city(), change=dailyWindow(b,'evening')-dailyWindow(a,'evening');
    const metric=(label,value,note,cl='')=>`<span class="stat-label">${esc(label)}</span><span class="stat-value ${cl}">${esc(value)}</span><span class="stat-note">${esc(note)}</span>`;
    $('metric-sunrise').innerHTML=metric('Scenario sunrise',fmtTime(b.sunrise),`Baseline ${fmtTime(a.sunrise)}`);
    $('metric-sunset').innerHTML=metric('Scenario sunset',fmtTime(b.sunset),`Baseline ${fmtTime(a.sunset)}`);
    $('metric-length').innerHTML=metric('Total daylight',duration(b.daylightMinutes),'Same sun in both policies');
    $('metric-change').innerHTML=metric('Evening window change',signedMinutes(change),`Weekday window: ${fmtTime(state.schedule.workEnd,false)} to ${fmtTime(state.schedule.sleep,false)}`,deltaClass(change));
    const shift=b.offset-a.offset;
    $('hero-summary').innerHTML=`<div><span class="hero-stat-value">${esc(loc.name)}</span><span class="hero-stat-label">${Math.abs(loc.lat).toFixed(1)}° ${loc.lat>=0?'N':'S'} · ${Math.abs(loc.lon).toFixed(1)}° ${loc.lon>=0?'E':'W'}</span></div><div><span class="hero-stat-value">${esc(signedMinutes(shift))}</span><span class="hero-stat-label">Clock shift on this date</span></div>`;
    if(a.offsetFallback || b.offsetFallback) notify('This browser could not resolve the selected time zone. A fixed standard offset is being used.');
  }
  function renderWakingSummary(){
    const {baseline:a,scenario:b,delta:d}=getSummary();
    const pair=annuals(), shifted=pair.a.reduce((n,day,i)=>n+Number(Math.abs(day.offset-pair.b[i].offset)>.01),0);
    const avg=d.waking/(a.workdays+a.weekendDays), shiftedAvg=shifted?d.waking/shifted:0;
    const card=(name,value,note,cl='')=>`<div class="waking-result ${cl}"><span class="stat-label">${esc(name)}</span><strong class="stat-value ${cl==='waking-net'?deltaClass(d.waking):''}">${esc(value)}</strong><span class="stat-note">${esc(note)}</span></div>`;
    const sign=deltaClass(d.waking), mainLabel=sign==='positive'?'Net waking daylight gained':sign==='negative'?'Net waking daylight lost':'Net waking daylight change';
    const context=`${city().name} · ${year()} · Scenario minus baseline`;
    const values=card(mainLabel,hours(d.waking,true),`${signedMinutes(avg)} per calendar day on average`,'waking-net')+
      card('Baseline waking daylight',hours(a.waking),policyName(state.baseline))+
      card('Scenario waking daylight',hours(b.waking),policyName(state.policy))+
      card('Days with a different clock',`${shifted} / ${a.workdays+a.weekendDays}`,shifted?`${signedMinutes(shiftedAvg)} average waking daylight change on shifted days`:'The selected policies use the same clock all year');
    const s=state.schedule, windowText=(w,e)=>`${fmtTime(w,false)}–${fmtTime(e,false)}`;
    const schedule=`Waking schedule: ${windowText(s.wake,s.sleep)} weekdays · ${s.weekendEnabled?windowText(s.weekendWake,s.weekendSleep):windowText(s.wake,s.sleep)} weekends${state.tilt===null?'':` · Hypothetical axial tilt ${state.tilt.toFixed(2)}°`}.`;
    if($('waking-summary-context').textContent!==context)$('waking-summary-context').textContent=context;
    if($('waking-summary-results').innerHTML!==values)$('waking-summary-results').innerHTML=values;
    if($('waking-summary-schedule').textContent!==schedule)$('waking-summary-schedule').textContent=schedule;
  }
  function renderWakingTimeline(a,b){
    const am=M.dayStats(a,state.schedule), bm=M.dayStats(b,state.schedule), r=M.routine(state.schedule,am.weekend);
    const change=bm.waking-am.waking;
    $('waking-timeline-context').textContent=`${dateLabel(a.date)} · ${am.weekend?'Weekend':'Weekday'} routine · local clock time`;
    $('waking-day-change').innerHTML=`<strong class="${deltaClass(change)}">${esc(signedMinutes(change))}</strong><span> net waking daylight on this date</span>`;
    const segment=(pair,kind)=>`<span class="clock-segment ${kind}" style="left:${pair[0]/14.4}%;width:${(pair[1]-pair[0])/14.4}%"></span>`;
    const ticks=Array.from({length:9},(_,i)=>`<span class="clock-tick ${i%2?'clock-tick-minor':''} ${i===0?'clock-tick-start':i===8?'clock-tick-end':''}" style="left:${i*12.5}%">${esc(state.time24?(i===8?'24:00':String(i*3).padStart(2,'0')+':00'):(i===0||i===8?'12am':i===4?'12pm':`${(i*3)%12}${i<4?'am':'pm'}`))}</span>`).join('');
    const guides=r.awake.flatMap(x=>x).filter(x=>x>0&&x<1440).map(x=>`<span class="clock-guide" style="left:${x/14.4}%"></span>`).join('');
    const track=(segments,kind)=>`<div class="clock-track ${kind}" aria-hidden="true">${segments}${guides}<div class="clock-gridlines"></div></div>`;
    const row=(day,stats,label,kind)=>{
      const awake=D.intersectIntervals(day.dayIntervals,r.awake),asleep=D.differenceIntervals(day.dayIntervals,r.awake);
      const segs=asleep.map(p=>segment(p,'lit-asleep')).join('')+awake.map(p=>segment(p,'lit-awake')).join('');
      const times=day.sunrise===null||day.sunset===null?`${duration(day.daylightMinutes)} daylight; ${day.sunrise===null?'no sunrise crossing':fmtTime(day.sunrise)} · ${day.sunset===null?'no sunset crossing':fmtTime(day.sunset)}`:`Sunrise ${fmtTime(day.sunrise)} · Sunset ${fmtTime(day.sunset)}`;
      return `<div class="clock-band-row"><div class="clock-band-label"><strong>${esc(label)}</strong><span>${esc(times)}</span><b>${esc(duration(stats.waking))} of daylight while awake</b></div>${track(segs,kind)}</div>`;
    };
    $('waking-clock-bands').innerHTML=`<div class="clock-ruler">${ticks}</div><div class="clock-band-row"><div class="clock-band-label"><strong>Waking window</strong><span>${esc(fmtTime(r.wake,false))}–${esc(fmtTime(r.sleep,false))}</span></div>${track(r.awake.map(p=>segment(p,'awake-window')).join(''),'awake-track')}</div>${row(a,am,'Baseline · '+policyName(state.baseline),'daylight-track')}${row(b,bm,'Scenario · '+policyName(state.policy),'daylight-track')}`;
  }
  function dayReadout(a,b){return `<div><span class="stat-label">${esc(dateLabel(a.date))}</span><span>${esc(city().name)}</span></div><div><span class="stat-label">Baseline · ${esc(offsetLabel(a.offset))}</span><span>${esc(fmtTime(a.sunrise))} – ${esc(fmtTime(a.sunset))}</span></div><div><span class="stat-label">Scenario · ${esc(offsetLabel(b.offset))}</span><span>${esc(fmtTime(b.sunrise))} – ${esc(fmtTime(b.sunset))}</span></div><div><span class="stat-label">Daylight unchanged</span><span>${esc(duration(a.daylightMinutes))}</span></div>${state.twilight?`<div><span class="stat-label">Scenario civil dawn / dusk</span><span>${esc(fmtTime(b.dawn))} / ${esc(fmtTime(b.dusk))}</span></div>`:''}`;}
  function renderAtlas(){
    const {a,b}=annuals(), selected=D.dayIndex(state.date);
    $('atlas-baseline-title').textContent=policyName(state.baseline);$('atlas-scenario-title').textContent=policyName(state.policy);
    $('atlas-legend').innerHTML=legend([['Daylight',C.day],...(state.twilight?[['Civil twilight',C.twilight]]:[]),['Darkness',C.night],['Gained',C.gain],['Lost',C.loss]]);
    const build=(days,baseline,isScenario)=>{
      const W=560,H=412,L=58,T=18,PW=482,PH=346,B=T+PH,n=days.length,dy=PH/1440;
      let body=rect(L,T,PW,PH,C.night,'rx="5"');
      for(let i=0;i<n;i++){
        const x=L+i/n*PW,w=PW/n+.35,d=days[i];
        if(state.twilight) for(const p of d.civilIntervals) body+=rect(x,T+p[0]*dy,w,(p[1]-p[0])*dy,C.twilight);
        for(const p of d.dayIntervals) body+=rect(x,T+p[0]*dy,w,(p[1]-p[0])*dy,C.day);
        if(isScenario){
          for(const p of D.differenceIntervals(d.dayIntervals,baseline[i].dayIntervals)) body+=rect(x,T+p[0]*dy,w,(p[1]-p[0])*dy,C.gain);
          for(const p of D.differenceIntervals(baseline[i].dayIntervals,d.dayIntervals)) body+=rect(x,T+p[0]*dy,w,(p[1]-p[0])*dy,C.loss);
        }
      }
      for(const h of [0,6,12,18,24]){const y=T+h*60*dy;body+=line(L,y,L+PW,y,'#ffffff',.8,'opacity=".26"');body+=text(L-10,y+5,hourLabel(h),'text-anchor="end" class="svg-label" font-size="16"');}
      for(let m=0;m<12;m+=2){const i=D.dayIndex(`${year()}-${String(m+1).padStart(2,'0')}-01`);const x=L+(i+12)/n*PW;body+=text(x,B+27,monthNames[m],'text-anchor="middle" class="svg-label" font-size="16"');}
      if(state.routine){
        for(const [time,label] of [[state.schedule.wake,'Wake'],[state.schedule.workEnd,'Work ends'],[state.schedule.sleep,'Sleep']]){
          const y=T+time*dy;body+=line(L,y,L+PW,y,'#fff',1,'stroke-dasharray="4 5" opacity=".75"');
          body+=`<rect x="${L+5}" y="${y-10}" width="${label.length*7.1+10}" height="18" rx="3" fill="${C.night}" opacity=".85"/>`;
          body+=text(L+10,y+3,label,'fill="#fff" font-size="12"');
        }
      }
      const sx=L+(selected+.5)/n*PW;body+=line(sx,T,sx,B,'#fff',2);body+=`<circle cx="${sx}" cy="${T+4}" r="4" fill="#fff"/>`;
      body+=rect(L,T,PW,PH,'transparent','data-atlas-hit="true" style="cursor:crosshair;touch-action:none"');
      const result=svg(W,H,body,`${isScenario?'Scenario':'Baseline'} annual daylight for ${city().name} in ${year()}. Horizontal: date. Vertical: clock hour.`,'tabindex="0" data-atlas="'+(isScenario?'scenario':'baseline')+'"');
      return result+`<p class="chart-help">${isScenario?'Green: daylight gained at that clock time. Rust: daylight lost.':'Drag across the year to choose a date. Use left and right arrow keys when the chart has focus.'}</p>`;
    };
    $('atlas-baseline').innerHTML=build(a,a,false);$('atlas-scenario').innerHTML=build(b,a,true);
    for(const id of ['atlas-baseline','atlas-scenario']){
      const chart=$(id).querySelector('svg'),hit=chart.querySelector('[data-atlas-hit]');
      const locate=e=>{const bounds=chart.getBoundingClientRect();return clamp(Math.floor(((e.clientX-bounds.left)/bounds.width*560-58)/482*a.length),0,a.length-1);};
      hit.addEventListener('pointermove',e=>{if(atlasDrag)return;const i=locate(e);$('atlas-readout').innerHTML=dayReadout(a[i],b[i]);tooltip(`<span class="tooltip-title">${esc(dateLabel(a[i].date))}</span><br>Baseline ${esc(fmtTime(a[i].sunrise))} – ${esc(fmtTime(a[i].sunset))}<br>Scenario ${esc(fmtTime(b[i].sunrise))} – ${esc(fmtTime(b[i].sunset))}<br>${esc(duration(a[i].daylightMinutes))} of daylight`,e);});
      hit.addEventListener('pointerdown',e=>{e.preventDefault();stopPlay();atlasDrag={id,year:year(),count:a.length};updateDate(a[locate(e)].date);});
      hit.addEventListener('pointerleave',()=>{hideTooltip();if(!atlasDrag)$('atlas-readout').innerHTML=dayReadout(a[selected],b[selected]);});
      chart.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();updateDate(D.dateFromDay(year(),clamp(D.dayIndex(state.date)+(e.key==='ArrowRight'?1:-1),0,a.length-1)));setTimeout(()=>$(id).querySelector('svg').focus(),20);}});
    }
    $('atlas-readout').innerHTML=dayReadout(a[selected],b[selected]);
    const shifted=b.filter((d,i)=>d.offset!==a[i].offset).length, shifts=[...new Set(b.map((d,i)=>d.offset-a[i].offset))].sort((x,y)=>x-y);
    $('atlas-insight').innerHTML=`<p class="eyebrow">WHAT THE YEAR REVEALS</p><h3>${shifted?`${shifted} days with a different clock.`:'These policies align here this year.'}</h3><p>${shifted?`The scenario shifts daylight by ${shifts.map(signedMinutes).join(' or ')} relative to the baseline. The daylight itself is unchanged; its overlap with your routine is what changes.`:'No clock shift separates the selected policies at this location. Try year-round DST, choose a different baseline, or explore another city.'}</p><p class="small muted">Dashed routine lines use your weekday clock times. Every column represents a 24-hour clock using that date’s noon offset, including clock-change dates.</p>`;
  }
  function arc(cx,cy,r,start,end){
    if(end-start>=1439.999) return `<circle cx="${cx}" cy="${cy}" r="${r}"/>`;
    const pt=t=>{const a=t/1440*Math.PI*2-Math.PI/2;return [cx+Math.cos(a)*r,cy+Math.sin(a)*r];};
    const [x1,y1]=pt(start),[x2,y2]=pt(end);
    return `<path d="M${x1.toFixed(3)} ${y1.toFixed(3)} A${r} ${r} 0 ${end-start>720?1:0} 1 ${x2.toFixed(3)} ${y2.toFixed(3)}"/>`;
  }
  function arcs(parts,r,color,width,extra=''){return `<g fill="none" stroke="${color}" stroke-width="${width}" ${extra}>${parts.map(p=>arc(230,225,r,p[0],p[1])).join('')}</g>`;}
  function renderClock(a,b){
    const draw=(d,base,scenario)=>{
      let body=`<circle cx="230" cy="225" r="161" fill="none" stroke="${C.night}" stroke-width="39"/>`;
      if(state.twilight) body+=arcs(d.civilIntervals,161,C.twilight,39);
      body+=arcs(d.dayIntervals,161,C.day,39);
      if(scenario){body+=arcs(D.differenceIntervals(d.dayIntervals,base.dayIntervals),190,C.gain,6);body+=arcs(D.differenceIntervals(base.dayIntervals,d.dayIntervals),190,C.loss,6);}
      for(let h=0;h<24;h++){
        const angle=h/12*Math.PI-Math.PI/2,major=h%6===0,r1=142,r2=major?154:148;
        body+=line(230+Math.cos(angle)*r1,225+Math.sin(angle)*r1,230+Math.cos(angle)*r2,225+Math.sin(angle)*r2,C.paper,major?2:1);
        if(major) body+=text(230+Math.cos(angle)*211,230+Math.sin(angle)*211,hourLabel(h),'text-anchor="middle" class="svg-label" font-size="16"');
      }
      if(state.routine){const dow=new Date(state.date+'T12:00:00Z').getUTCDay(),r=M.routine(state.schedule,dow===0||dow===6);body+=`<circle cx="230" cy="225" r="118" fill="none" stroke="#e5e8df" stroke-width="12"/>`;body+=arcs(r.awake,118,C.gain,12);body+=`<circle cx="230" cy="225" r="96" fill="none" stroke="#e5e8df" stroke-width="9"/>`;body+=arcs(r.work,96,C.work,9);}
      body+=text(230,205,duration(d.daylightMinutes),'text-anchor="middle" fill="'+C.ink+'" font-family="Georgia,serif" font-size="36"');
      body+=text(230,231,'of daylight','text-anchor="middle" class="svg-label" font-size="15"');
      body+=text(230,258,offsetLabel(d.offset),'text-anchor="middle" class="svg-label" font-size="14"');
      body+=text(230,444,`${fmtTime(d.sunrise)} sunrise · ${fmtTime(d.sunset)} sunset`,'text-anchor="middle" class="svg-label" font-size="15"');
      return svg(460,468,body,`${scenario?'Scenario':'Baseline'} 24-hour solar clock. ${duration(d.daylightMinutes)} daylight, sunrise ${fmtTime(d.sunrise)}, sunset ${fmtTime(d.sunset)}.`);
    };
    $('clock-baseline-title').textContent=policyName(state.baseline);$('clock-scenario-title').textContent=policyName(state.policy);
    $('clock-baseline').innerHTML=draw(a,a,false);$('clock-scenario').innerHTML=draw(b,a,true);
    $('clock-detail').innerHTML=dayReadout(a,b);
    const plus=M.total(D.differenceIntervals(b.dayIntervals,a.dayIntervals)),minus=M.total(D.differenceIntervals(a.dayIntervals,b.dayIntervals));
    $('clock-insight').innerHTML=`<div class="chart-legend">${legend([['Daylight',C.day],...(state.twilight?[['Civil twilight',C.twilight]]:[]),['Gained clock time',C.gain],['Lost clock time',C.loss],...(state.routine?[['Waking ring',C.gain],['Working ring',C.work]]:[])])}</div><h3>${Math.abs(b.offset-a.offset)<.1?'No rotation on this date.':`${Math.abs(b.offset-a.offset)} minutes ${b.offset>a.offset?'forward':'back'}.`}</h3><p>The scenario adds ${duration(plus)} of daylight at some clock times and removes ${duration(minus)} at others. These changes balance. A gain only becomes useful to your routine when it overlaps an activity you value.</p><p class="small muted">${state.routine?'Inner rings show your selected day’s waking and working hours. ':''}The outermost scenario accents show daylight gained and lost relative to the baseline. Civil twilight is displayed separately and is excluded from daylight totals.</p>`;
  }
  function project(lon,lat){return [(lon+180)/360*1000,(90-lat)/180*500+5];}
  function worldPath(){
    if(mapGeometry) return mapGeometry;
    const geo=window.DAYLIGHT_WORLD;
    if(!geo) return '';
    let polygons=[];
    const unpack=g=>{if(!g)return;if(g.type==='FeatureCollection')g.features.forEach(unpack);else if(g.type==='Feature')unpack(g.geometry);else if(g.type==='MultiPolygon')polygons.push(...g.coordinates);else if(g.type==='Polygon')polygons.push(g.coordinates);};unpack(geo);
    mapGeometry=polygons.map(poly=>poly.map(ring=>ring.map((p,i)=>{const [x,y]=project(p[0],p[1]);return `${i?'L':'M'}${x.toFixed(2)},${y.toFixed(2)}`;}).join('')+'Z').join('')).join('');
    return mapGeometry;
  }
  function mapValue(a,b){
    if(state.metric==='sunset') return b.sunset===null?null:mod(b.sunset,1440);
    if(state.metric==='duration')return b.daylightMinutes;
    return dailyWindow(b,state.metric)-dailyWindow(a,state.metric);
  }
  function colorMix(a,b,f){const aa=a.match(/\w\w/g).map(s=>parseInt(s,16)),bb=b.match(/\w\w/g).map(s=>parseInt(s,16));return '#'+aa.map((v,i)=>Math.round(v+(bb[i]-v)*clamp(f,0,1)).toString(16).padStart(2,'0')).join('');}
  function mapColor(v){if(v===null)return '#a3adb5';if(state.metric==='sunset')return colorMix('7896ba','ecc269',(v-16*60)/(8*60));if(state.metric==='duration')return colorMix('7896ba','ecc269',v/1440);return v>=0?colorMix('d3d7cf','79b89b',v/90):colorMix('d3d7cf','ce8069',-v/90);}
  function mapValueLabel(v){return v===null?'No sunset crossing':state.metric==='sunset'?fmtTime(v,false):state.metric==='duration'?duration(v):signedMinutes(v);}
  function applyMapView(){const el=$('map-svg');if(el)el.setAttribute('viewBox',`${mapView.x} ${mapView.y} ${mapView.w} ${mapView.h}`);}
  function zoomMap(factor){
    const w=clamp(mapView.w*factor,180,1000),h=w*.51;
    mapView={x:clamp(mapView.x+(mapView.w-w)/2,0,1000-w),y:clamp(mapView.y+(mapView.h-h)/2,0,510-h),w,h};applyMapView();
  }
  function renderMap(){
    const title=$('map-metric').selectedOptions[0].textContent;
    const results=cities.map(loc=>{const a=solar(loc,state.baseline),b=solar(loc,state.policy);return {loc,a,b,value:mapValue(a,b)};});
    let body=rect(0,0,1000,510,'#142b3a');
    for(let lon=-180;lon<=180;lon+=30){const x=project(lon,0)[0];body+=line(x,5,x,505,'#406071',.7,'opacity=".48"');}
    for(let lat=-60;lat<=60;lat+=30){const y=project(0,lat)[1];body+=line(0,y,1000,y,'#406071',.7,'opacity=".48"');body+=text(9,y-5,lat===0?'Equator':`${Math.abs(lat)}° ${lat>0?'N':'S'}`,'fill="#9db0b7" font-size="12"');}
    body+=`<path d="${worldPath()}" fill="#425c5b" fill-rule="evenodd" stroke="#60716a" stroke-width=".5"/>`;
    const sorted=results.slice().sort((a,b)=>Number(a.loc.id===state.city)-Number(b.loc.id===state.city));
    for(const r of sorted){
      const [x,y]=project(r.loc.lon,r.loc.lat),selected=r.loc.id===state.city;
      body+=`<g class="map-city" data-city="${esc(r.loc.id)}" tabindex="0" role="button" aria-label="Explore ${esc(r.loc.name)}: ${esc(mapValueLabel(r.value))}" style="cursor:pointer"><title>${esc(r.loc.name)} · ${esc(mapValueLabel(r.value))}</title>`;
      if(selected)body+=`<circle cx="${x}" cy="${y}" r="12" fill="none" stroke="#fff" stroke-width="1.7"/>`;
      body+=`<circle cx="${x}" cy="${y}" r="${selected?7:5}" fill="${mapColor(r.value)}" stroke="#122734" stroke-width="1.5"/>`;
      if(selected)body+=text(x+17,y+4,r.loc.name,'fill="#fff" font-size="17" font-weight="600" stroke="#142b3a" stroke-width="4" paint-order="stroke"');
      body+='</g>';
    }
    $('map-container').innerHTML=svg(1000,510,body,`${title}, ${dateLabel(state.date)}. Select a city or use the data table below.`,'id="map-svg" style="touch-action:none"');applyMapView();
    const map=$('map-svg');let start=null,moved=false;
    map.addEventListener('pointerdown',e=>{if(e.button!==0)return;start={x:e.clientX,y:e.clientY,v:{...mapView}};moved=false;});
    map.addEventListener('pointermove',e=>{if(!start)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;if(Math.abs(dx)+Math.abs(dy)>4){moved=true;mapDragging=true;hideTooltip();const r=map.getBoundingClientRect();mapView.x=clamp(start.v.x-dx/r.width*start.v.w,0,1000-mapView.w);mapView.y=clamp(start.v.y-dy/r.height*start.v.h,0,510-mapView.h);applyMapView();}});
    const end=()=>{start=null;setTimeout(()=>{mapDragging=false;},0);};map.addEventListener('pointerup',end);map.addEventListener('pointerleave',end);map.addEventListener('pointercancel',end);
    map.addEventListener('wheel',e=>{if(e.ctrlKey){e.preventDefault();zoomMap(e.deltaY>0?1.2:.8);}},{passive:false});
    map.querySelectorAll('[data-city]').forEach(el=>{
      const r=results.find(v=>v.loc.id===el.dataset.city),select=()=>{if(!moved&&!mapDragging){state.city=r.loc.id;render();save();}};
      el.addEventListener('click',select);el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();moved=false;select();const next=Array.from($('map-svg').querySelectorAll('[data-city]')).find(n=>n.dataset.city===r.loc.id);if(next)next.focus();}});
      const tip=e=>{if(!start)tooltip(`<span class="tooltip-title">${esc(r.loc.name)}</span><br>${esc(title)}: ${esc(mapValueLabel(r.value))}<br>Scenario sun: ${esc(fmtTime(r.b.sunrise))} – ${esc(fmtTime(r.b.sunset))}<br>${esc(offsetLabel(r.b.offset))}`,e);};
      el.addEventListener('pointermove',tip);el.addEventListener('focus',tip);el.addEventListener('pointerleave',hideTooltip);el.addEventListener('blur',hideTooltip);
    });
    if(state.metric==='duration')$('map-legend').innerHTML=legend([['0 h',mapColor(0)],['12 h',mapColor(720)],['24 h',mapColor(1440)]]);
    else if(state.metric==='sunset')$('map-legend').innerHTML=legend([[fmtTime(960,false),mapColor(960)],[fmtTime(1200,false),mapColor(1200)],[fmtTime(1439,false),mapColor(1440)]]);
    else $('map-legend').innerHTML=legend([['Less daylight',C.loss],['No change','#d3d7cf'],['More daylight',C.gain]]);
    const r=results.find(v=>v.loc.id===state.city);
    $('map-readout').innerHTML=dayReadout(r.a,r.b);
    const ordered=results.slice().sort((a,b)=>a.loc.name.localeCompare(b.loc.name));
    $('map-table').innerHTML=`<p class="small muted map-method">${['morning','evening','waking'].includes(state.metric)?'Map changes use your weekday clock windows on the selected date, including weekend dates, to make geographic comparisons consistent.':'Colors refer to the scenario on the selected date.'} City markers are calculated individually. The coast map does not depict legal time-zone boundaries.</p><details class="map-data-details"><summary>See the numbers for all ${cities.length} locations</summary><div class="table-wrap"><table class="data-table"><thead><tr><th>Location</th><th>${esc(title)}</th><th>Scenario sunrise</th><th>Scenario sunset</th><th>Daylight</th></tr></thead><tbody>${ordered.map(v=>`<tr${v.loc.id===state.city?' class="selected-row"':''}><th><button type="button" class="text-button" data-map-pick="${esc(v.loc.id)}">${esc(v.loc.name)}</button></th><td>${esc(mapValueLabel(v.value))}</td><td>${esc(fmtTime(v.b.sunrise))}</td><td>${esc(fmtTime(v.b.sunset))}</td><td>${esc(duration(v.b.daylightMinutes))}</td></tr>`).join('')}</tbody></table></div></details>`;
    $('map-table').querySelectorAll('[data-map-pick]').forEach(el=>el.addEventListener('click',()=>{state.city=el.dataset.mapPick;render();save();}));
  }
  function renderSimulator(){
    const sum=getSummary(),{baseline:a,scenario:b,delta:d}=sum;
    const box=(name,value,note)=>`<div class="delta-card"><span class="stat-label">${esc(name)}</span><span class="stat-value ${deltaClass(value)}">${esc(hours(value,true))}</span><span class="stat-note">${esc(note)}</span></div>`;
    $('sim-metrics').innerHTML=box('Before-work daylight',d.morning,'All weekdays in the selected year')+box('After-work daylight',d.evening,'All weekdays in the selected year')+box('Total waking daylight',d.waking,'Weekdays and weekends combined');
    const rows=[['Before work','morning'],['During work','work'],['After work','evening'],['Weekend waking','weekendWaking'],['Other waking','other'],['All waking hours','waking']];
    const W=650,H=rows.length*61+46,L=188,R=565,mid=(L+R)/2,half=(R-L)/2,max=Math.max(60,...rows.map(([,k])=>Math.abs(d[k])));
    let body=line(mid,20,mid,H-24,C.line,1.4);
    for(let i=0;i<rows.length;i++){
      const [name,key]=rows[i],value=d[key],y=24+i*61,w=Math.abs(value)/max*(half-10),x=value>=0?mid:mid-w;
      body+=text(0,y+20,name,'class="svg-label" font-size="16"');
      body+=rect(L,y, R-L,31,'#f0f1eb','rx="4"');body+=line(mid,y,mid,y+31,C.line);
      body+=rect(x,y+3,Math.max(w,Math.abs(value)<.05?1:0),25,value>=0?C.gain:C.loss,'rx="3"');
      body+=text(640,y+21,hours(value,true),'text-anchor="end" fill="'+C.ink+'" font-size="16"');
      body+=text(0,y+42,`${hours(a[key])} → ${hours(b[key])}`,'class="svg-muted" font-size="12"');
    }
    body+=text(L,H-4,'LESS','class="svg-muted" font-size="12"');body+=text(R,H-4,'MORE','text-anchor="end" class="svg-muted" font-size="12"');
    $('sim-bars').innerHTML=svg(W,H,body,`Annual daylight change by activity in ${year()}, ${city().name}`)+`<p class="small muted">${esc(shortLabels[state.baseline])} to ${esc(shortLabels[state.policy])}. Workdays: ${a.workdays}; weekend days: ${a.weekendDays}. Total waking includes the categories above; it is not an additional category.</p>`;
    const monthly=a.months.map((m,i)=>({morning:b.months[i].morning-m.morning,evening:b.months[i].evening-m.evening,waking:b.months[i].waking-m.waking}));
    const mW=650,mH=280,mL=52,mT=20,mPW=580,zero=134,amp=96,mMax=Math.max(60,...monthly.flatMap(m=>[Math.abs(m.morning),Math.abs(m.evening),Math.abs(m.waking)]));
    let mb='';
    for(const t of [-1,0,1]){const y=zero-t*amp;mb+=line(mL,y,mL+mPW,y,C.line,1,t?'stroke-dasharray="3 5"':'');mb+=text(mL-8,y+5,`${Math.round(t*mMax/60)}h`,'text-anchor="end" class="svg-label" font-size="14"');}
    let path='';
    monthly.forEach((m,i)=>{const x=mL+(i+.5)*mPW/12;const by=(v,dx,color)=>{const h=Math.abs(v)/mMax*amp;return rect(x+dx, v>=0?zero-h:zero,13,h,color,'rx="2"');};mb+=by(m.morning,-16,C.loss)+by(m.evening,2,C.gain);const py=zero-m.waking/mMax*amp;path+=`${i?'L':'M'}${x},${py}`;mb+=text(x,255,monthNames[i],'text-anchor="middle" class="svg-label" font-size="14"');mb+=`<circle cx="${x}" cy="${py}" r="3" fill="${C.ink}"><title>${monthNames[i]}: waking ${hours(m.waking,true)}, before work ${hours(m.morning,true)}, after work ${hours(m.evening,true)}</title></circle>`;});
    mb+=`<path d="${path}" fill="none" stroke="${C.ink}" stroke-width="2"/>`;
    $('sim-monthly').innerHTML=svg(mW,mH,mb,`Monthly daylight changes. Before work, after work, and total waking daylight.`)+`<div class="chart-legend">${legend([['Before work',C.loss],['After work',C.gain],['Total waking',C.ink]])}</div><p class="small muted">Bar colors identify activities. Values above zero are gains; values below zero are losses.</p>`;
    $('sim-score').innerHTML=`<div><span class="stat-label">Your preference score</span><span class="stat-value ${deltaClass(d.score)}">${esc(hours(d.score,true))}</span><span class="stat-note">weighted daylight-hour difference</span></div><p>${esc(state.schedule.morningWeight)} × before-work daylight + ${esc(state.schedule.eveningWeight)} × after-work daylight + 1 × weekend waking daylight. Work hours and other waking hours do not contribute to this preference score.</p>`;
    $('sim-insight').innerHTML=`<p class="eyebrow">A ROUTINE, NOT A UNIVERSAL ANSWER</p><h3>${d.waking>.1?'More light in your waking hours.':d.waking<-.1?'Less light in your waking hours.':'A different distribution, the same waking total.'}</h3><p>On your routine, the scenario gives ${hours(b.waking)} of waking daylight in ${year()}, compared with ${hours(a.waking)} under the baseline. You wake in darkness on ${b.darkWakes} days (${a.darkWakes} baseline). At least an hour of daylight remains within your after-work window on ${b.afterWorkDays} weekdays (${a.afterWorkDays} baseline).</p><p class="small muted">Overlap is a scheduling measure, not a measure of time spent outdoors, energy use, health, or economic benefit. No holidays are subtracted. Disabling the weekend override reuses weekday wake and sleep times on non-working Saturdays and Sundays. Overnight routines are supported. Waking time outside the morning/work/evening partition appears as “Other waking.”</p>`;
    $('optimization-results').hidden=true;
  }
  function optimize(){
    stopPlay();
    const el=$('optimization-results');el.hidden=false;el.innerHTML='<p class="small muted">Calculating 17 clock offsets…</p>';$('optimal-button').disabled=true;
    setTimeout(()=>{
      try{
        const loc=city(),base=M.annualStats(D.annual(loc,year(),state.baseline,state.shift),state.schedule),scores=[];
        for(let shift=-120;shift<=120;shift+=15){const s=M.annualStats(D.annual(loc,year(),'custom',shift),state.schedule);scores.push({shift,score:s.score-base.score,waking:s.waking-base.waking});}
        const best=Math.max(...scores.map(s=>s.score)),winners=scores.filter(s=>Math.abs(s.score-best)<.01),chosen=winners.slice().sort((a,b)=>Math.abs(a.shift)-Math.abs(b.shift))[0];
        let body='',W=650,H=210,L=55,PW=575,top=20,bottom=166,low=Math.min(0,...scores.map(s=>s.score)),high=Math.max(1,...scores.map(s=>s.score)),y=v=>bottom-(v-low)/(high-low)*(bottom-top);
        body+=line(L,y(0),L+PW,y(0),C.line,1);let path='';scores.forEach((s,i)=>{const x=L+i/16*PW;path+=`${i?'L':'M'}${x},${y(s.score)}`;body+=`<circle cx="${x}" cy="${y(s.score)}" r="${s===chosen?5:3}" fill="${s===chosen?C.gain:C.ink}"><title>${s.shift} minutes: ${hours(s.score,true)} weighted difference</title></circle>`;if(i%4===0)body+=text(x,198,`${s.shift>0?'+':''}${s.shift}m`,'text-anchor="middle" class="svg-label" font-size="14"');});body+=`<path d="${path}" fill="none" stroke="${C.ink}" stroke-width="2"/>`;body+=text(L-8,top+5,hours(high),'text-anchor="end" class="svg-muted" font-size="12"');body+=text(L-8,bottom,hours(low),'text-anchor="end" class="svg-muted" font-size="12"');
        el.innerHTML=`<article class="chart-card optimization-card"><h3>${esc(signedMinutes(chosen.shift))} from standard time</h3><p>Highest preference score ${winners.length>1?`(tied across ${winners.length} tested offsets)`:'among the tested offsets'}: ${esc(hours(best,true))} relative to the baseline. Total waking daylight: ${esc(hours(chosen.waking,true))}.</p>${svg(W,H,body,'Preference score across fixed offsets from minus two hours to plus two hours.')}<p class="small muted">The search uses 15-minute steps from −120 to +120 minutes. Results depend on the routine, weights, and search range, and do not identify an overall best public policy. Ties select the offset closest to standard time.</p><button type="button" class="button" id="apply-offset">Explore this offset</button></article>`;
        $('apply-offset').addEventListener('click',()=>{state.policy='custom';state.shift=chosen.shift;render();save();notify('The selected offset now applies to all five views.');});
      } catch(e){el.textContent='This comparison could not be calculated. Check the location and year.';console.error(e);}finally{$('optimal-button').disabled=false;}
    },30);
  }
  function renderCompare(){
    const selected=state.compare.map(id=>cities.find(c=>c.id===id)).filter(Boolean);
    $('comparison-chips').innerHTML=selected.map(c=>`<span class="city-chip"><button type="button" class="chip-name" data-comparison-pick="${esc(c.id)}">${esc(c.name)}</button><button type="button" class="chip-remove" data-remove-city="${esc(c.id)}" aria-label="Remove ${esc(c.name)}"${selected.length===1?' disabled':''}>×</button></span>`).join('');
    $('comparison-chips').querySelectorAll('[data-remove-city]').forEach(el=>el.addEventListener('click',()=>{if(state.compare.length>1){state.compare=state.compare.filter(c=>c!==el.dataset.removeCity);renderCompare();save();}}));
    $('comparison-chips').querySelectorAll('[data-comparison-pick]').forEach(el=>el.addEventListener('click',()=>{state.city=el.dataset.comparisonPick;render();save();}));
    $('comparison-add-button').disabled=selected.length>=8;
    const W=1000,L=174,T=42,PW=804,row=100,H=T+selected.length*row+32;
    let body='';for(let h=0;h<=24;h+=3){const x=L+h/24*PW;body+=line(x,T-7,x,H-30,C.line,1);body+=text(x,21,hourLabel(h),'text-anchor="middle" class="svg-label" font-size="15"');}
    const data=selected.map(loc=>({loc,a:solar(loc,state.baseline),b:solar(loc,state.policy)}));
    for(let i=0;i<data.length;i++){
      const {loc,a,b}=data[i],y=T+i*row;
      body+=text(0,y+20,loc.name,'class="svg-title" font-size="18"');body+=text(0,y+42,`${Math.abs(loc.lat).toFixed(1)}° ${loc.lat>=0?'N':'S'} · ${duration(b.daylightMinutes)}`,'class="svg-muted" font-size="13"');
      [a,b].forEach((d,j)=>{const yy=y+j*31;body+=rect(L,yy,PW,22,C.night,'rx="3"');if(state.twilight)for(const p of d.civilIntervals)body+=rect(L+p[0]/1440*PW,yy,(p[1]-p[0])/1440*PW,22,C.twilight);for(const p of d.dayIntervals)body+=rect(L+p[0]/1440*PW,yy,(p[1]-p[0])/1440*PW,22,C.day);
        if(j){for(const p of D.differenceIntervals(d.dayIntervals,a.dayIntervals))body+=rect(L+p[0]/1440*PW,yy,(p[1]-p[0])/1440*PW,22,C.gain);for(const p of D.differenceIntervals(a.dayIntervals,d.dayIntervals))body+=rect(L+p[0]/1440*PW,yy,(p[1]-p[0])/1440*PW,22,C.loss);}
        body+=text(L+8,yy+15,j?'WHAT IF':'BASELINE','fill="#fff" font-size="10" font-weight="600" paint-order="stroke" stroke="'+C.night+'" stroke-width="3"');
      });
      body+=text(L,y+75,`Scenario ${fmtTime(b.sunrise)} – ${fmtTime(b.sunset)} · ${offsetLabel(b.offset)}`,'class="svg-muted" font-size="13"');
    }
    $('comparison-chart').innerHTML=`<div class="wide-chart">${svg(W,H,body,`Daylight for ${selected.length} locations on ${dateLabel(state.date)}, with baseline and scenario rows.`)}</div><p class="small muted">All rows show each city’s own local date and clock. The rows are not simultaneous UTC snapshots. Upper row: baseline. Lower row: scenario, with gains and losses highlighted.</p>`;
    const tableRows=data.map(({loc,a,b})=>{
      const all=D.annual(loc,year(),state.policy,state.shift),rises=all.filter(d=>d.sunrise!==null),sets=all.filter(d=>d.sunset!==null);
      const latest=rises.reduce((best,d)=>!best||mod(d.sunrise,1440)>mod(best.sunrise,1440)?d:best,null),earliest=sets.reduce((best,d)=>!best||mod(d.sunset,1440)<mod(best.sunset,1440)?d:best,null);
      return `<tr><th>${esc(loc.name)}<span class="table-sub">${esc(loc.zone)}</span></th><td>${esc(fmtTime(b.sunrise))}<span class="table-sub">${esc(fmtTime(a.sunrise))} baseline</span></td><td>${esc(fmtTime(b.sunset))}<span class="table-sub">${esc(fmtTime(a.sunset))} baseline</span></td><td>${esc(duration(b.daylightMinutes))}</td><td class="${deltaClass(dailyWindow(b,'evening')-dailyWindow(a,'evening'))}">${esc(signedMinutes(dailyWindow(b,'evening')-dailyWindow(a,'evening')))}</td><td>${latest?esc(fmtTime(latest.sunrise,false)):'No crossing'}<span class="table-sub">${latest?esc(dateLabel(latest.date,true)):''}</span></td><td>${earliest?esc(fmtTime(earliest.sunset,false)):'No crossing'}<span class="table-sub">${earliest?esc(dateLabel(earliest.date,true)):''}</span></td></tr>`;
    });
    $('comparison-table').innerHTML=`<table class="data-table"><caption>Selected date and annual extremes under the scenario · ${year()}</caption><thead><tr><th>Location</th><th>Sunrise</th><th>Sunset</th><th>Daylight</th><th>Evening change</th><th>Latest sunrise in year</th><th>Earliest sunset in year</th></tr></thead><tbody>${tableRows.join('')}</tbody></table>`;
    const longest=data.reduce((best,r)=>r.b.daylightMinutes>best.b.daylightMinutes?r:best,data[0]),shortest=data.reduce((best,r)=>r.b.daylightMinutes<best.b.daylightMinutes?r:best,data[0]);
    $('comparison-insight').innerHTML=`<p class="eyebrow">THE GEOGRAPHIC DIFFERENCE</p><h3>${selected.length>1?`${esc(duration(longest.b.daylightMinutes-shortest.b.daylightMinutes))} separates the longest and shortest day.`:'Add another location to compare.'}</h3><p>${selected.length>1?`${esc(longest.loc.name)} has the most daylight in this group on the selected date (${esc(duration(longest.b.daylightMinutes))}); ${esc(shortest.loc.name)} has the least (${esc(duration(shortest.b.daylightMinutes))}).`:''} Clock policy changes clock readings. Latitude and season change the amount of daylight. Longitude and the chosen time zone determine where that light falls on the clock.</p><p class="small muted">Evening change uses the same weekday clock window in every city. Annual extremes compare clock readings on dates with a crossing; continuous-light and no-crossing dates are omitted. Values near midnight can carry an adjacent-day marker.</p>`;
  }
  function render(){
    try{
      hideTooltip();D.setTilt(state.tilt);syncControls();
      $('planet-banner').hidden=state.tilt===null;$('planet-banner-text').textContent=state.tilt===null?'':`Hypothetical Earth · ${state.tilt.toFixed(2)}° axial tilt · all views use this geometry`;
      const a=solar(city(),state.baseline),b=solar(city(),state.policy);renderHeader(a,b);renderWakingSummary();renderWakingTimeline(a,b);
      if(state.tab==='atlas')renderAtlas();else if(state.tab==='clock')renderClock(a,b);else if(state.tab==='map')renderMap();else if(state.tab==='simulator')renderSimulator();else if(state.tab==='compare')renderCompare();else window.DaylightPlanetUI.render(city(),state.date,state.tilt);
    }catch(error){console.error(error);notify('This view could not be calculated. Reset the view or check the location, date, and time-zone settings.');}
  }
  function queueRender(){if(renderFrame)return;renderFrame=requestAnimationFrame(()=>{renderFrame=0;render();save();});}
  function updateDate(iso){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(iso) || iso<'2000-01-01' || iso>'2100-12-31')return;
    const parsed=new Date(iso+'T12:00:00Z');if(isNaN(parsed)||parsed.toISOString().slice(0,10)!==iso)return;
    state.date=iso;queueRender();
  }
  function stopPlay(){if(playing){clearInterval(playing);playing=null;}$('play-button').innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 4 9 6-9 6Z"/></svg><span>Play year</span>';$('play-button').setAttribute('aria-label','Play through the year');}
  function togglePlay(){
    if(playing){stopPlay();return;}
    $('play-button').innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 4h4v12H5zm6 0h4v12h-4z"/></svg><span>Pause</span>';$('play-button').setAttribute('aria-label','Pause year animation');
    const startDate=state.date,animationYear=year(),count=D.daysInYear(animationYear);let progressed=0;
    playing=setInterval(()=>{progressed+=3;if(progressed>=count){updateDate(startDate);stopPlay();}else updateDate(D.dateFromDay(animationYear,mod(D.dayIndex(startDate)+progressed,count)));},170);
  }
  function showDialog(id){stopPlay();hideTooltip();const d=$(id);if(typeof d.showModal==='function')d.showModal();else{d.setAttribute('open','');d.scrollIntoView({block:'center'});}}
  function closeDialog(el){const d=el.closest('dialog');if(d){if(typeof d.close==='function')d.close();else d.removeAttribute('open');}}
  async function copyShare(){
    const el=$('share-url');
    try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(el.value);notify('View link copied.');$('share-dialog').close();return;}}catch(_){}
    el.focus();el.select();notify('Select and copy the view link from the box.');
  }
  function share(){
    const shareState={...state,customCities:state.customCities.filter(c=>c.id===state.city||state.compare.includes(c.id))};
    const url=location.href.split('#')[0]+'#view='+encodeURIComponent(JSON.stringify(shareState));
    $('share-url').value=url;showDialog('share-dialog');
    if(location.protocol==='file:')notify('This is a local-file link. Publish to GitHub Pages before sharing a link with others.');
  }
  function csvCell(value){let s=value===null||value===undefined?'':String(value);if(/^[=+@\t\r]/.test(s)||(/^-.+/.test(s)&&!Number.isFinite(Number(s))))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
  function csvTime(n){if(n===null)return '';const day=Math.floor(Math.round(n)/1440),t=mod(Math.round(n),1440);return `${String(Math.floor(t/60)).padStart(2,'0')}:${String(t%60).padStart(2,'0')}${day?` (${day>0?'+':''}${day}d)`:''}`;}
  function exportCSV(){
    const loc=city(),{a,b}=annuals(),num=n=>Math.round(n*100)/100;
    const header=['date','location','latitude','longitude','iana_timezone','baseline_policy','scenario_policy','custom_shift_minutes','standard_utc_offset_minutes','baseline_utc_offset_minutes','scenario_utc_offset_minutes','baseline_sunrise','baseline_sunset','scenario_sunrise','scenario_sunset','scenario_civil_dawn','scenario_civil_dusk','daylight_minutes','baseline_waking_daylight_minutes','scenario_waking_daylight_minutes','waking_change_minutes','before_work_change_minutes','after_work_change_minutes','weekend_waking_change_minutes','wake_minutes','sleep_minutes','work_start_minutes','work_end_minutes','weekend_wake_minutes','weekend_sleep_minutes','weekend_override','morning_weight','evening_weight','clock_method','offset_fallback','axial_tilt_degrees','solar_model'];
    const rows=[header];
    a.forEach((ad,i)=>{const bd=b[i],am=M.dayStats(ad,state.schedule),bm=M.dayStats(bd,state.schedule),s=state.schedule;rows.push([ad.date,loc.name,loc.lat,loc.lon,loc.zone,policyName(state.baseline),policyName(state.policy),state.policy==='custom'?state.shift:'',loc.standardOffset,ad.offset,bd.offset,csvTime(ad.sunrise),csvTime(ad.sunset),csvTime(bd.sunrise),csvTime(bd.sunset),csvTime(bd.dawn),csvTime(bd.dusk),num(bd.daylightMinutes),num(am.waking),num(bm.waking),num(bm.waking-am.waking),num(bm.morning-am.morning),num(bm.evening-am.evening),num(bm.weekendWaking-am.weekendWaking),s.wake,s.sleep,s.workStart,s.workEnd,s.weekendWake,s.weekendSleep,s.weekendEnabled,s.morningWeight,s.eveningWeight,'Representative 24-hour clock using local noon offset',ad.offsetFallback||bd.offsetFallback,state.tilt===null?D.dateGeometry(ad.date,null,loc.lon).obliquity:state.tilt,state.tilt===null?'Date-dependent Earth geometry':'Hypothetical daily geometry']);});
    const content='\uFEFF'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n');
    const blob=new Blob([content],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download=`Daylight_${loc.id}_${year()}.csv`;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);notify(`Exported ${a.length} daily records for ${loc.name}.`);
  }
  function readSchedule(){
    const next={...state.schedule,weekendEnabled:$('weekend-enabled').checked},fields={'wake-time':'wake','sleep-time':'sleep','work-start':'workStart','work-end':'workEnd','weekend-wake':'weekendWake','weekend-sleep':'weekendSleep'};
    for(const [id,k] of Object.entries(fields)){const el=$(id);el.setCustomValidity('');if(!next.weekendEnabled && id.startsWith('weekend-'))continue;if(!/^\d{2}:\d{2}$/.test(el.value))return;const [h,m]=el.value.split(':').map(Number);next[k]=h*60+m;}
    if(next.wake===next.sleep){$('sleep-time').setCustomValidity('Choose different waking and sleeping times.');$('sleep-time').reportValidity();return;}
    if(next.weekendEnabled && next.weekendWake===next.weekendSleep){$('weekend-sleep').setCustomValidity('Choose different waking and sleeping times.');$('weekend-sleep').reportValidity();return;}
    if(next.workStart===next.workEnd){$('work-end').setCustomValidity('Choose a work period shorter than 24 hours with different start and end times.');$('work-end').reportValidity();return;}
    next.weekendEnabled=$('weekend-enabled').checked;next.morningWeight=Number($('morning-weight').value);next.eveningWeight=Number($('evening-weight').value);
    state.schedule=next;syncSchedule();queueRender();
  }
  function addCustom(e){
    e.preventDefault();const form=$('custom-location-form');if(!form.reportValidity())return;
    if(state.customCities.length>=30){$('custom-error').textContent='Up to 30 custom locations can be saved. Reset the view to clear custom locations.';return;}
    const zone=$('custom-zone').value.trim();
    try{new Intl.DateTimeFormat('en-US',{timeZone:zone}).format(new Date());}catch(_){$('custom-error').textContent='Use a valid IANA time-zone identifier, such as America/New_York, Europe/London, or Etc/UTC.';return;}
    const loc={id:'custom-'+Date.now().toString(36),name:$('custom-name').value.trim()||'Custom location',lat:Number($('custom-lat').value),lon:Number($('custom-lon').value),zone,standardOffset:Number($('custom-offset').value),country:'Custom',region:'Custom location'};
    state.customCities.push(loc);cities.push(loc);state.city=loc.id;populateLocations();$('custom-error').textContent='';$('custom-location-dialog').close();render();save();notify(`${loc.name} added to all location selectors.`);
  }
  function bind(){
    document.addEventListener('pointermove',e=>{if(!atlasDrag)return;e.preventDefault();const chart=$(atlasDrag.id).querySelector('svg'),r=chart.getBoundingClientRect();const i=clamp(Math.floor(((e.clientX-r.left)/r.width*560-58)/482*atlasDrag.count),0,atlasDrag.count-1);updateDate(D.dateFromDay(atlasDrag.year,i));},{passive:false});
    document.addEventListener('pointerup',()=>{atlasDrag=null;});document.addEventListener('pointercancel',()=>{atlasDrag=null;});
    $('waking-adjust').addEventListener('click',()=>{state.tab='simulator';render();save();const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;$('tab-simulator').focus({preventScroll:true});$('explorer').scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'});});
    $('location-select').addEventListener('change',e=>{state.city=e.target.value;queueRender();});
    $('date-input').addEventListener('change',e=>{stopPlay();if(e.target.validity.valid)updateDate(e.target.value);});
    $('baseline-select').addEventListener('change',e=>{state.baseline=e.target.value;queueRender();});
    $('policy-select').addEventListener('change',e=>{state.policy=e.target.value;queueRender();});
    $('custom-shift').addEventListener('input',e=>{state.shift=Number(e.target.value);queueRender();});
    $('year-slider').addEventListener('input',e=>{stopPlay();updateDate(D.dateFromDay(year(),Number(e.target.value)));});
    $('play-button').addEventListener('click',togglePlay);
    document.querySelectorAll('[data-preset]').forEach(b=>b.addEventListener('click',()=>{stopPlay();let iso;if(b.dataset.preset==='today'){const now=new Date();iso=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;}else iso=year()+'-'+({march:'03-20',june:'06-21',september:'09-22',december:'12-21'})[b.dataset.preset];updateDate(iso);}));
    $('time-format-button').addEventListener('click',()=>{state.time24=!state.time24;queueRender();});
    $('show-twilight').addEventListener('change',e=>{state.twilight=e.target.checked;queueRender();});$('show-routine').addEventListener('change',e=>{state.routine=e.target.checked;queueRender();});
    $('reset-button').addEventListener('click',()=>{stopPlay();state=freshState();cities=Array.from(window.DAYLIGHT_CITIES);summaryCache.clear();mapView={x:0,y:0,w:1000,h:510};try{history.replaceState(null,'',location.href.split('#')[0]);}catch(_){}populateLocations();syncSchedule();render();save();notify('Starting view restored.');});
    for(const tab of tabs){
      $('tab-'+tab).addEventListener('click',()=>{state.tab=tab;render();save();});
      $('tab-'+tab).addEventListener('keydown',e=>{let i=tabs.indexOf(tab);if(e.key==='ArrowRight')i=(i+1)%tabs.length;else if(e.key==='ArrowLeft')i=(i+tabs.length-1)%tabs.length;else if(e.key==='Home')i=0;else if(e.key==='End')i=tabs.length-1;else return;e.preventDefault();state.tab=tabs[i];render();save();$('tab-'+state.tab).focus();});
    }
    $('about-button').addEventListener('click',()=>showDialog('about-dialog'));$('custom-location-button').addEventListener('click',()=>showDialog('custom-location-dialog'));
    document.querySelectorAll('[data-close-dialog]').forEach(b=>b.addEventListener('click',()=>closeDialog(b)));
    document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));
    $('custom-location-form').addEventListener('submit',addCustom);$('share-button').addEventListener('click',share);$('share-copy-button').addEventListener('click',copyShare);$('export-button').addEventListener('click',exportCSV);
    $('map-metric').addEventListener('change',e=>{state.metric=e.target.value;renderMap();save();});$('map-zoom-in').addEventListener('click',()=>zoomMap(.7));$('map-zoom-out').addEventListener('click',()=>zoomMap(1/.7));$('map-reset').addEventListener('click',()=>{mapView={x:0,y:0,w:1000,h:510};applyMapView();});
    $('schedule-form').addEventListener('submit',e=>e.preventDefault());$('schedule-form').addEventListener('change',readSchedule);$('morning-weight').addEventListener('input',readSchedule);$('evening-weight').addEventListener('input',readSchedule);
    $('schedule-preset').addEventListener('change',e=>{
      const presets={office:{wake:420,sleep:1380,workStart:540,workEnd:1020},early:{wake:300,sleep:1260,workStart:420,workEnd:900},late:{wake:540,sleep:60,workStart:660,workEnd:1140},outdoor:{wake:360,sleep:1320,workStart:420,workEnd:840}};
      state.schedule={...state.schedule,...presets[e.target.value]};syncSchedule();queueRender();
    });
    $('optimal-button').addEventListener('click',optimize);
    $('comparison-add-button').addEventListener('click',()=>{const id=$('comparison-add-select').value;if(state.compare.includes(id)){notify('That location is already included.');return;}if(state.compare.length>=8){notify('Remove a location to add another.');return;}state.compare.push(id);renderCompare();save();});
    $('comparison-preset-button').addEventListener('click',()=>{const presets={florida:['miami','orlando','tallahassee','pensacola'],us:['orlando','boston','chicago','seattle','phoenix','anchorage'],latitude:['singapore','orlando','new-york','london','reykjavik','tromso'],world:['orlando','london','mumbai','tokyo','sydney','auckland']};state.compare=presets[$('comparison-preset').value];renderCompare();save();});
    window.addEventListener('hashchange',()=>{stopPlay();hydrate();populateLocations();syncSchedule();render();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlay();});window.addEventListener('scroll',hideTooltip,{passive:true});
  }
  hydrate();populateLocations();syncSchedule();bind();
  window.DaylightPlanetUI.bind(value=>{stopPlay();state.tilt=value;annualKey='';summaryCache.clear();$('optimization-results').hidden=true;queueRender();},()=>({location:city(),date:state.date,tilt:state.tilt}));
  render();
})();
