/* Daylight Lab solar and clock-time model. No dependencies or network calls.
 * Formulas: NOAA solar calculation conventions / Meeus solar geometry.
 * This original implementation is approximate; see docs/CALCULATIONS.md.
 */
(function (root) {
  'use strict';
  const RAD = Math.PI / 180;
  const DAY = 1440;
  const MS_DAY = 86400000;
  const EPS = 1e-8;
  let activeTilt = null;
  const astronomyCache = new Map();
  const annualCache = new Map();
  const offsetCache = new Map();
  const formatterCache = new Map();
  const mod = function (v, n) { return ((v % n) + n) % n; };
  const clamp = function (v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };

  function utcDate(year, month, day) {
    const result = new Date(0);
    result.setUTCHours(0, 0, 0, 0);
    result.setUTCFullYear(year, month, day);
    return result;
  }
  function validYear(year) {
    if (!Number.isInteger(year) || year < 1 || year > 9999) throw new RangeError('Year must be an integer from 1 to 9999.');
    return year;
  }
  function parseDate(iso) {
    if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new RangeError('Date must be YYYY-MM-DD.');
    const parts = iso.split('-').map(Number);
    validYear(parts[0]);
    const result = utcDate(parts[0], parts[1] - 1, parts[2]);
    if (result.toISOString().slice(0, 10) !== iso) throw new RangeError('Invalid calendar date.');
    return result;
  }
  function daysInYear(year) {
    validYear(year);
    return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 366 : 365;
  }
  function dateFromDay(year, index) {
    const count = daysInYear(year);
    if (!Number.isInteger(index) || index < 0 || index >= count) throw new RangeError('Day index is outside the year.');
    return new Date(utcDate(year, 0, 1).getTime() + index * MS_DAY).toISOString().slice(0, 10);
  }
  function dayIndex(iso) {
    const date = parseDate(iso);
    return Math.round((date.getTime() - utcDate(date.getUTCFullYear(), 0, 1).getTime()) / MS_DAY);
  }
  function validateLocation(location) {
    if (!location || !Number.isFinite(location.lat) || location.lat < -90 || location.lat > 90 ||
        !Number.isFinite(location.lon) || location.lon < -180 || location.lon > 180 ||
        !Number.isFinite(location.standardOffset) || location.standardOffset < -840 || location.standardOffset > 840) {
      throw new RangeError('A location needs valid latitude, longitude and a standard UTC offset in minutes.');
    }
  }
  function locationKey(location) {
    return [location.lat, location.lon, location.zone || '', location.standardOffset].join('|');
  }
  function cacheSet(cache, key, value, maximum) {
    if (cache.size >= maximum) cache.delete(cache.keys().next().value);
    cache.set(key, value);
    return value;
  }
  function formatter(zone) {
    if (!formatterCache.has(zone)) {
      formatterCache.set(zone, new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', {
        timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
      }));
    }
    return formatterCache.get(zone);
  }
  function offsetAt(zone, instant) {
    const parts = Object.fromEntries(formatter(zone).formatToParts(new Date(instant)).map(function (p) { return [p.type, p.value]; }));
    const local = utcDate(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
    local.setUTCHours(Number(parts.hour) % 24, Number(parts.minute), Number(parts.second), 0);
    return Math.round((local.getTime() - instant) / 60000);
  }
  function offsetFor(location, iso, policy, customShift) {
    validateLocation(location);
    const midnight = parseDate(iso).getTime();
    policy = policy || 'observed';
    customShift = customShift === undefined ? 60 : Number(customShift);
    if (policy === 'standard') return { minutes: location.standardOffset, source: 'Fixed standard-time comparison', fallback: false };
    if (policy === 'daylight') return { minutes: location.standardOffset + 60, source: 'Hypothetical standard time plus 60 minutes', fallback: false };
    if (policy === 'custom') {
      if (!Number.isInteger(customShift) || customShift < -120 || customShift > 120) throw new RangeError('Custom shift must be an integer from -120 to 120 minutes.');
      return { minutes: location.standardOffset + customShift, source: 'Hypothetical custom clock shift', fallback: false };
    }
    if (policy !== 'observed') throw new RangeError('Unknown clock policy.');
    const key = [location.zone, location.standardOffset, iso].join('|');
    if (offsetCache.has(key)) return offsetCache.get(key);
    let value;
    try {
      if (!location.zone) throw new Error('No IANA zone');
      let offset = location.standardOffset;
      for (let i = 0; i < 3; i += 1) offset = offsetAt(location.zone, midnight + (720 - offset) * 60000);
      if (!Number.isFinite(offset) || Math.abs(offset) > 900) throw new Error('Invalid IANA offset');
      value = Object.freeze({ minutes: offset, source: 'Browser IANA rules at local noon: ' + location.zone, fallback: false });
    } catch (_) {
      value = Object.freeze({ minutes: location.standardOffset, source: 'IANA zone unavailable; fixed standard-offset fallback', fallback: true });
    }
    return cacheSet(offsetCache, key, value, 60000);
  }

  // Apparent solar declination and equation of time at Julian date jd.
  function geometry(jd, tilt = activeTilt) {
    const t = (jd - 2451545) / 36525;
    const meanLong = mod(280.46646 + t * (36000.76983 + t * 0.0003032), 360);
    const meanAnomaly = 357.52911 + t * (35999.05029 - 0.0001537 * t);
    const eccentricity = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
    const anomaly = meanAnomaly * RAD;
    const centre = Math.sin(anomaly) * (1.914602 - t * (0.004817 + 0.000014 * t))
      + Math.sin(2 * anomaly) * (0.019993 - 0.000101 * t) + Math.sin(3 * anomaly) * 0.000289;
    const omega = (125.04 - 1934.136 * t) * RAD;
    const apparentLong = (meanLong + centre - 0.00569 - 0.00478 * Math.sin(omega)) * RAD;
    const meanObliquity = 23 + (26 + ((21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60)) / 60;
    const obliquity = (tilt === null ? meanObliquity + 0.00256 * Math.cos(omega) : tilt) * RAD;
    const declination = Math.asin(Math.sin(obliquity) * Math.sin(apparentLong));
    const y = Math.pow(Math.tan(obliquity / 2), 2);
    const longitude = meanLong * RAD;
    const equation = y * Math.sin(2 * longitude) - 2 * eccentricity * Math.sin(anomaly)
      + 4 * eccentricity * y * Math.sin(anomaly) * Math.cos(2 * longitude)
      - 0.5 * y * y * Math.sin(4 * longitude)
      - 1.25 * eccentricity * eccentricity * Math.sin(2 * anomaly);
    return { declination: declination, equation: 4 * equation / RAD, longitude: mod(apparentLong / RAD, 360), obliquity: obliquity / RAD };
  }
  function altitude(jd, minute, latitude, longitude) {
    const g = geometry(jd + minute / DAY);
    const angle = ((minute + g.equation + 4 * longitude) / 4 - 180) * RAD;
    return Math.asin(clamp(Math.sin(latitude * RAD) * Math.sin(g.declination)
      + Math.cos(latitude * RAD) * Math.cos(g.declination) * Math.cos(angle), -1, 1)) / RAD;
  }
  function eventRoot(jd, left, right, threshold, latitude, longitude) {
    let positive = altitude(jd, left, latitude, longitude) >= threshold;
    for (let i = 0; i < 24; i += 1) {
      const middle = (left + right) / 2;
      if ((altitude(jd, middle, latitude, longitude) >= threshold) === positive) left = middle;
      else right = middle;
    }
    return (left + right) / 2;
  }
  function thresholdIntervals(samples, jd, threshold, latitude, longitude) {
    const intervals = [];
    const rises = [];
    const sets = [];
    let above = samples[0].altitude >= threshold;
    let open = above ? samples[0].time : null;
    for (let i = 1; i < samples.length; i += 1) {
      const nextAbove = samples[i].altitude >= threshold;
      if (above !== nextAbove) {
        const crossing = eventRoot(jd, samples[i - 1].time, samples[i].time, threshold, latitude, longitude);
        if (nextAbove) { rises.push(crossing); open = crossing; }
        else { sets.push(crossing); intervals.push([open, crossing]); open = null; }
      }
      above = nextAbove;
    }
    if (open !== null) intervals.push([open, samples[samples.length - 1].time]);
    return {
      intervals: intervals,
      rises: rises,
      sets: sets,
      minutes: intervals.reduce(function (sum, v) { return sum + v[1] - v[0]; }, 0)
    };
  }
  function setTilt(value) {
    if (value !== null && (!Number.isFinite(value) || value < 0 || value > 90)) throw new RangeError('Tilt must be 0 to 90 degrees, or null for actual Earth.');
    activeTilt = value;
  }
  function daylightLength(latitude, declination, threshold = -0.833) {
    const a = Math.sin(latitude * RAD) * Math.sin(declination * RAD);
    const b = Math.cos(latitude * RAD) * Math.cos(declination * RAD);
    const h = Math.sin(threshold * RAD);
    if (Math.abs(b) < 1e-12) return a >= h ? DAY : 0;
    return DAY / Math.PI * Math.acos(clamp((h-a)/b,-1,1));
  }
  function dateGeometry(iso, tilt = activeTilt, longitude = 0) {
    const jd = parseDate(iso).getTime()/MS_DAY + 2440587.5;
    let noon = 720-4*longitude;
    for(let i=0;i<4;i++) noon=720-4*longitude-geometry(jd+noon/DAY,tilt).equation;
    const g=geometry(jd+noon/DAY,tilt);
    return {noon, declination:g.declination/RAD, longitude:g.longitude, obliquity:g.obliquity};
  }
  function analyticalAstronomy(location, iso) {
    const g=dateGeometry(iso,activeTilt,location.lon);
    function threshold(h) {
      const minutes=daylightLength(location.lat,g.declination,h);
      if(minutes <= EPS) return {minutes:0,intervals:[],rises:[],sets:[]};
      if(minutes >= DAY-EPS) return {minutes:DAY,intervals:[[g.noon-720,g.noon+720]],rises:[],sets:[]};
      const rise=g.noon-minutes/2, set=g.noon+minutes/2;
      return {minutes,intervals:[[rise,set]],rises:[rise],sets:[set]};
    }
    return {noon:g.noon,day:threshold(-0.833),civil:threshold(-6)};
  }
  function astronomy(location, iso) {
    const key = [location.lat, location.lon, iso, activeTilt].join('|');
    if (astronomyCache.has(key)) return astronomyCache.get(key);
    if(activeTilt !== null) return cacheSet(astronomyCache,key,analyticalAstronomy(location,iso),25000);
    const jd = parseDate(iso).getTime() / MS_DAY + 2440587.5;
    let noon = 720 - 4 * location.lon;
    for (let i = 0; i < 4; i += 1) noon = 720 - 4 * location.lon - geometry(jd + noon / DAY).equation;
    const start = noon - 720;
    const samples = [];
    for (let i = 0; i <= 144; i += 1) {
      const time = start + i * 10;
      samples.push({ time: time, altitude: altitude(jd, time, location.lat, location.lon) });
    }
    // Include near-noon and near-midnight points to resolve short polar events.
    [start + 0.25, start + 1, noon - 1, noon - 0.25, noon + 0.25, noon + 1, start + DAY - 1, start + DAY - 0.25].forEach(function (time) {
      samples.push({ time: time, altitude: altitude(jd, time, location.lat, location.lon) });
    });
    samples.sort(function (a, b) { return a.time - b.time; });
    const day = thresholdIntervals(samples, jd, -0.833, location.lat, location.lon);
    const civil = thresholdIntervals(samples, jd, -6, location.lat, location.lon);
    return cacheSet(astronomyCache, key, { noon: noon, day: day, civil: civil }, 25000);
  }

  function unionIntervals() {
    const input = Array.prototype.slice.call(arguments).flat().map(function (v) {
      return [clamp(v[0], 0, DAY), clamp(v[1], 0, DAY)];
    }).filter(function (v) { return Number.isFinite(v[0]) && Number.isFinite(v[1]) && v[1] > v[0] + EPS; });
    input.sort(function (a, b) { return a[0] - b[0]; });
    const result = [];
    input.forEach(function (v) {
      const last = result[result.length - 1];
      if (last && v[0] <= last[1] + EPS) last[1] = Math.max(last[1], v[1]);
      else result.push(v.slice());
    });
    return result;
  }
  function wrapInterval(start, end) {
    const length = end - start;
    if (length <= EPS) return [];
    if (length >= DAY - EPS) return [[0, DAY]];
    const first = mod(start, DAY);
    const last = first + length;
    return last <= DAY ? [[first, last]] : [[first, DAY], [0, last - DAY]];
  }
  function shiftIntervals(intervals, offset) {
    return unionIntervals.apply(null, intervals.map(function (v) { return wrapInterval(v[0] + offset, v[1] + offset); }));
  }
  function intersectIntervals(a, b) {
    const left = unionIntervals(a);
    const right = unionIntervals(b);
    const result = [];
    let i = 0;
    let j = 0;
    while (i < left.length && j < right.length) {
      const start = Math.max(left[i][0], right[j][0]);
      const end = Math.min(left[i][1], right[j][1]);
      if (end > start + EPS) result.push([start, end]);
      if (left[i][1] < right[j][1]) i += 1; else j += 1;
    }
    return result;
  }
  function differenceIntervals(a, b) {
    let result = unionIntervals(a);
    unionIntervals(b).forEach(function (remove) {
      result = result.flatMap(function (v) {
        if (remove[1] <= v[0] || remove[0] >= v[1]) return [v];
        const pieces = [];
        if (remove[0] > v[0] + EPS) pieces.push([v[0], remove[0]]);
        if (remove[1] < v[1] - EPS) pieces.push([remove[1], v[1]]);
        return pieces;
      });
    });
    return result;
  }
  function overlap(intervals, start, end) {
    if (!Number.isFinite(start) || !Number.isFinite(end)) return 0;
    let duration = end - start;
    if (duration < 0) duration = mod(duration, DAY);
    const schedule = duration >= DAY ? [[0, DAY]] : wrapInterval(start, start + duration);
    return intersectIntervals(intervals, schedule).reduce(function (sum, v) { return sum + v[1] - v[0]; }, 0);
  }
  function frozenIntervals(intervals) {
    return Object.freeze(intervals.map(function (v) { return Object.freeze(v); }));
  }
  function solarDay(location, iso, policy, customShift) {
    validateLocation(location);
    const clock = offsetFor(location, iso, policy || 'observed', customShift);
    const astro = astronomy(location, iso);
    const dayIntervals = shiftIntervals(astro.day.intervals, clock.minutes);
    const civilIntervals = shiftIntervals(astro.civil.intervals, clock.minutes);
    const event = function (list) { return list.length ? list[0] + clock.minutes : null; };
    return Object.freeze({
      date: iso,
      offset: clock.minutes,
      offsetSource: clock.source,
      sunrise: event(astro.day.rises),
      sunset: event(astro.day.sets),
      dawn: event(astro.civil.rises),
      dusk: event(astro.civil.sets),
      noon: astro.noon + clock.minutes,
      daylightMinutes: clamp(astro.day.minutes, 0, DAY),
      civilMinutes: clamp(astro.civil.minutes, 0, DAY),
      dayIntervals: frozenIntervals(dayIntervals),
      civilIntervals: frozenIntervals(civilIntervals),
      twilightIntervals: frozenIntervals(differenceIntervals(civilIntervals, dayIntervals)),
      polar: astro.day.minutes >= DAY - EPS ? 'day' : astro.day.minutes <= EPS ? 'night' : null,
      offsetFallback: clock.fallback
    });
  }
  function annual(location, year, policy, customShift) {
    validateLocation(location);
    const count = daysInYear(year);
    policy = policy || 'observed';
    customShift = customShift === undefined ? 60 : customShift;
    const key = [locationKey(location), year, policy, customShift, activeTilt].join('|');
    if (annualCache.has(key)) return annualCache.get(key);
    const result = [];
    for (let i = 0; i < count; i += 1) result.push(solarDay(location, dateFromDay(year, i), policy, customShift));
    return cacheSet(annualCache, key, Object.freeze(result), 80);
  }
  const api = Object.freeze({
    daysInYear: daysInYear, dateFromDay: dateFromDay, dayIndex: dayIndex,
    setTilt, dateGeometry, daylightLength,
    offsetFor: offsetFor, solarDay: solarDay, annual: annual,
    overlap: overlap, differenceIntervals: differenceIntervals,
    intersectIntervals: intersectIntervals, unionIntervals: unionIntervals
  });
  root.Daylight = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
