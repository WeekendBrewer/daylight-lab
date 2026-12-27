/* The Daylight Lab: schedule arithmetic. No network or third-party runtime. */
(function (root) {
  'use strict';
  const D = root.Daylight || (typeof require === 'function' ? require('./solar.js') : null);
  const mod = (n, m) => ((n % m) + m) % m;
  const total = a => a.reduce((n, p) => n + p[1] - p[0], 0);
  const defaults = Object.freeze({wake:420, sleep:1380, workStart:540, workEnd:1020,
    weekendWake:480, weekendSleep:1380, weekendEnabled:true, morningWeight:1, eveningWeight:1});
  function span(start, duration) {
    if (duration <= 0) return [];
    if (duration >= 1440) return [[0,1440]];
    start = mod(start,1440);
    return start + duration <= 1440 ? [[start,start+duration]] : [[0,start+duration-1440],[start,1440]];
  }
  function intervals(start, end) { return span(start,mod(end-start,1440)); }
  function routine(schedule, weekend) {
    const s = Object.assign({}, defaults, schedule);
    const wake = weekend && s.weekendEnabled ? s.weekendWake : s.wake;
    const sleep = weekend && s.weekendEnabled ? s.weekendSleep : s.sleep;
    const duration = mod(sleep-wake,1440);
    const awake = span(wake,duration);
    if (weekend) return {wake,sleep,awake,morning:[],work:[],evening:[],weekend:awake,other:[]};
    const workDuration = mod(s.workEnd-s.workStart,1440);
    const relativeStart = mod(s.workStart-wake,1440);
    const pieces = [];
    for (const shift of [-1440,0,1440]) {
      const a = Math.max(0,relativeStart+shift), b = Math.min(duration,relativeStart+shift+workDuration);
      if (b > a) pieces.push([a,b]);
    }
    pieces.sort((a,b) => a[0]-b[0]);
    const work = D.unionIntervals(...pieces.map(p=>span(wake+p[0],p[1]-p[0])));
    const morning = pieces.length ? span(wake,pieces[0][0]) : [];
    const last = pieces.length ? pieces[pieces.length-1][1] : duration;
    const evening = span(wake+last,duration-last);
    const other = D.differenceIntervals(awake,D.unionIntervals(work,morning,evening));
    return {wake,sleep,awake,morning,work,evening,weekend:[],other};
  }
  function dayStats(day, schedule, forceWeekday) {
    const dow = new Date(day.date+'T12:00:00Z').getUTCDay();
    const weekend = !forceWeekday && (dow===0 || dow===6);
    const r = routine(schedule,weekend), out = {date:day.date,weekend,daylight:day.daylightMinutes};
    for (const k of ['morning','work','evening','weekend','other','awake']) {
      out[k==='awake'?'waking':k==='weekend'?'weekendWaking':k] = total(D.intersectIntervals(day.dayIntervals,r[k]));
    }
    out.darkWake = !day.dayIntervals.some(p=>r.wake>=p[0] && r.wake<p[1]);
    out.hourAfterWork = !weekend && out.evening>=60;
    return out;
  }
  function annualStats(days, schedule) {
    const s=Object.assign({},defaults,schedule), keys=['morning','work','evening','weekendWaking','other','waking','daylight'];
    const totals=Object.fromEntries(keys.map(k=>[k,0]));
    const months=Array.from({length:12},(_,month)=>({month,...Object.fromEntries(keys.map(k=>[k,0]))}));
    let darkWakes=0, afterWorkDays=0, workdays=0, weekendDays=0;
    for(const day of days){
      const d=dayStats(day,s), month=Number(day.date.slice(5,7))-1;
      keys.forEach(k=>{totals[k]+=d[k];months[month][k]+=d[k];});
      darkWakes+=Number(d.darkWake); afterWorkDays+=Number(d.hourAfterWork);
      if(d.weekend) weekendDays++; else workdays++;
    }
    return {...totals,months,darkWakes,afterWorkDays,workdays,weekendDays,
      score:totals.morning*s.morningWeight+totals.evening*s.eveningWeight+totals.weekendWaking};
  }
  function compare(baseline, scenario, schedule) {
    const a=annualStats(baseline,schedule), b=annualStats(scenario,schedule), delta={};
    for(const k of ['morning','work','evening','weekendWaking','other','waking','daylight','darkWakes','afterWorkDays','score']) delta[k]=b[k]-a[k];
    return {baseline:a,scenario:b,delta};
  }
  const API={defaults,span,intervals,routine,dayStats,annualStats,compare,total};
  root.DaylightMetrics=API;
  if(typeof module!=='undefined' && module.exports) module.exports=API;
})(typeof globalThis!=='undefined'?globalThis:this);
