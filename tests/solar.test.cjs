'use strict';
/* Run: node --test tests/solar.test.cjs
 * These tests cover computational invariants and actual clock-rule edge cases.
 * They do not certify astronomical accuracy or the currency of installed tz data.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const D = require('../js/solar.js');
const cities = require('../js/locations.js');
const city = id => cities.find(c => c.id === id);
const total = intervals => intervals.reduce((sum, pair) => sum + pair[1] - pair[0], 0);
const near = (a, b, tolerance = 0.00001) => assert.ok(Math.abs(a - b) < tolerance, `${a} differs from ${b}`);

function validateIntervals(intervals) {
  let last = 0;
  for (const pair of intervals) {
    assert.ok(Number.isFinite(pair[0]) && Number.isFinite(pair[1]));
    assert.ok(pair[0] >= 0 && pair[1] <= 1440 && pair[1] > pair[0]);
    assert.ok(pair[0] >= last);
    last = pair[1];
  }
}

test('Gregorian dates handle leap years, centuries, boundaries and invalid dates', () => {
  assert.equal(D.daysInYear(2024), 366);
  assert.equal(D.daysInYear(2026), 365);
  assert.equal(D.daysInYear(1900), 365);
  assert.equal(D.daysInYear(2000), 366);
  assert.equal(D.dateFromDay(2024, 59), '2024-02-29');
  assert.equal(D.dateFromDay(2026, 59), '2026-03-01');
  assert.equal(D.dateFromDay(2024, 365), '2024-12-31');
  assert.equal(D.dayIndex('2024-12-31'), 365);
  assert.equal(D.dayIndex('2026-12-31'), 364);
  assert.throws(() => D.dayIndex('2026-02-29'), RangeError);
  assert.throws(() => D.dateFromDay(2026, 365), RangeError);
});

test('US observed offsets change on both 2026 transition dates at local noon', () => {
  const c = city('orlando');
  assert.equal(D.offsetFor(c, '2026-03-07', 'observed').minutes, -300);
  assert.equal(D.offsetFor(c, '2026-03-08', 'observed').minutes, -240);
  assert.equal(D.offsetFor(c, '2026-10-31', 'observed').minutes, -240);
  assert.equal(D.offsetFor(c, '2026-11-01', 'observed').minutes, -300);
  assert.equal(D.offsetFor(c, '2026-06-21', 'standard').minutes, -300);
  assert.equal(D.offsetFor(c, '2026-12-21', 'daylight').minutes, -240);
});

test('Southern Hemisphere rules and no-DST locations are not reversed or forced', () => {
  const s = city('sydney');
  assert.equal(D.offsetFor(s, '2026-04-04', 'observed').minutes, 660);
  assert.equal(D.offsetFor(s, '2026-04-05', 'observed').minutes, 600);
  assert.equal(D.offsetFor(s, '2026-10-03', 'observed').minutes, 600);
  assert.equal(D.offsetFor(s, '2026-10-04', 'observed').minutes, 660);
  for (const iso of ['2026-01-01', '2026-06-21', '2026-12-21']) {
    assert.equal(D.offsetFor(city('phoenix'), iso, 'observed').minutes, -420);
    assert.equal(D.offsetFor(city('perth'), iso, 'observed').minutes, 480);
  }
});

test('Fractional offsets and a real 30-minute seasonal change remain intact', () => {
  assert.equal(D.offsetFor(city('kathmandu'), '2026-06-21', 'observed').minutes, 345);
  assert.equal(D.offsetFor(city('mumbai'), '2026-06-21', 'observed').minutes, 330);
  assert.equal(D.offsetFor(city('lord-howe'), '2026-01-15', 'observed').minutes, 660);
  assert.equal(D.offsetFor(city('lord-howe'), '2026-07-15', 'observed').minutes, 630);
  assert.equal(D.offsetFor(city('lord-howe'), '2026-07-15', 'daylight').minutes, 690);
  assert.equal(D.offsetFor(city('orlando'), '2026-06-21', 'custom', 45).minutes, -255);
  assert.throws(() => D.offsetFor(city('orlando'), '2026-06-21', 'custom', 135), RangeError);
});

test('Unsupported IANA zones use an explicit standard-offset fallback', () => {
  const c = { ...city('orlando'), zone: 'Invalid/Unavailable' };
  const result = D.offsetFor(c, '2026-06-21', 'observed');
  assert.equal(result.minutes, -300);
  assert.equal(result.fallback, true);
  assert.match(result.source, /fallback/);
  assert.equal(D.solarDay(c, '2026-06-21').offsetFallback, true);
});

test('Policy changes shift clock events, conserve sunlight, and balance redistributed time', () => {
  for (const id of ['orlando', 'seattle', 'sydney', 'kathmandu', 'reykjavik']) {
    for (const iso of ['2026-03-20', '2026-06-21', '2026-12-21']) {
      const base = D.solarDay(city(id), iso, 'standard');
      const changed = D.solarDay(city(id), iso, 'daylight');
      near(changed.daylightMinutes, base.daylightMinutes);
      near(total(changed.dayIntervals), base.daylightMinutes);
      near(total(base.dayIntervals), base.daylightMinutes);
      if (base.sunrise !== null) near(changed.sunrise - base.sunrise, 60);
      if (base.sunset !== null) near(changed.sunset - base.sunset, 60);
      const gained = total(D.differenceIntervals(changed.dayIntervals, base.dayIntervals));
      const lost = total(D.differenceIntervals(base.dayIntervals, changed.dayIntervals));
      near(gained, lost);
    }
  }
  const base = D.solarDay(city('orlando'), '2026-06-21', 'standard');
  const changed = D.solarDay(city('orlando'), '2026-06-21', 'daylight');
  near(D.overlap(changed.dayIntervals, 1020, 1260) - D.overlap(base.dayIntervals, 1020, 1260), 60);
  assert.ok(D.overlap(changed.dayIntervals, 300, 540) < D.overlap(base.dayIntervals, 300, 540));
});

test('Polar day, polar night and civil twilight produce finite interval states', () => {
  const summer = D.solarDay(city('tromso'), '2026-06-21');
  const winter = D.solarDay(city('tromso'), '2026-12-21');
  assert.equal(summer.polar, 'day');
  assert.equal(summer.daylightMinutes, 1440);
  assert.deepEqual(summer.dayIntervals, [[0, 1440]]);
  assert.equal(summer.sunrise, null);
  assert.equal(summer.sunset, null);
  assert.equal(winter.polar, 'night');
  assert.equal(winter.daylightMinutes, 0);
  assert.deepEqual(winter.dayIntervals, []);
  assert.ok(winter.civilMinutes > 200 && winter.civilMinutes < 320);
  assert.equal(winter.sunrise, null);
  assert.ok(Number.isFinite(winter.dawn));
  for (const lat of [-90, 90]) {
    for (const iso of ['2026-03-20', '2026-06-21', '2026-09-22', '2026-12-21']) {
      const result = D.solarDay({ lat, lon: 0, standardOffset: 0, zone: 'Etc/UTC' }, iso);
      assert.ok(Number.isFinite(result.daylightMinutes));
      validateIntervals(result.dayIntervals);
      validateIntervals(result.civilIntervals);
    }
  }
});

test('Midnight-crossing sunlight and overnight schedules preserve overlap correctly', () => {
  const day = D.solarDay(city('reykjavik'), '2026-06-21', 'daylight');
  assert.equal(day.dayIntervals.length, 2);
  assert.ok(day.sunset > 1440);
  near(total(day.dayIntervals), day.daylightMinutes);
  near(D.overlap([[0, 120], [1200, 1440]], 1320, 60), 180);
  near(D.overlap([[0, 120], [1200, 1440]], 0, 1440), 360);
  near(D.overlap([[0, 1440]], 420, 420), 0);
  assert.deepEqual(D.differenceIntervals([[0, 1440]], [[360, 1080]]), [[0, 360], [1080, 1440]]);
  assert.deepEqual(D.intersectIntervals([[0, 120], [1200, 1440]], [[60, 1300]]), [[60, 120], [1200, 1300]]);
  assert.deepEqual(D.unionIntervals([[0, 60], [120, 180]], [[30, 130]]), [[0, 180]]);
});

test('Seasonal geography is credible and independent of the clock policy', () => {
  const northSummer = D.solarDay(city('orlando'), '2026-06-21', 'observed');
  const northWinter = D.solarDay(city('orlando'), '2026-12-21', 'observed');
  assert.ok(northSummer.sunrise > 6 * 60 && northSummer.sunrise < 7 * 60);
  assert.ok(northSummer.sunset > 20 * 60 && northSummer.sunset < 21 * 60);
  assert.ok(northSummer.daylightMinutes > 13 * 60 && northSummer.daylightMinutes < 15 * 60);
  assert.ok(northWinter.daylightMinutes > 10 * 60 && northWinter.daylightMinutes < 11 * 60);
  assert.ok(D.solarDay(city('sydney'), '2026-06-21').daylightMinutes < D.solarDay(city('sydney'), '2026-12-21').daylightMinutes);
});

test('All curated locations have valid annual daylight, twilight and offset results', () => {
  assert.equal(new Set(cities.map(c => c.id)).size, cities.length);
  for (const c of cities) {
    const all = D.annual(c, 2026, 'observed');
    assert.equal(all.length, 365);
    assert.equal(all[0].date, '2026-01-01');
    assert.equal(all[364].date, '2026-12-31');
    for (const d of all) {
      assert.equal(d.offsetFallback, false, `${c.name}: unavailable timezone`);
      validateIntervals(d.dayIntervals);
      validateIntervals(d.civilIntervals);
      near(total(d.dayIntervals), d.daylightMinutes);
      near(total(d.civilIntervals), d.civilMinutes);
      assert.ok(d.civilMinutes + 0.00001 >= d.daylightMinutes);
      near(total(D.differenceIntervals(d.dayIntervals, d.civilIntervals)), 0);
      for (const key of ['sunrise', 'sunset', 'dawn', 'dusk', 'noon']) assert.ok(d[key] === null || Number.isFinite(d[key]));
    }
  }
  assert.equal(D.annual(city('orlando'), 2024).length, 366);
});

test('Results do not depend on the computer host timezone', () => {
  const enginePath = path.resolve(__dirname, '../js/solar.js');
  const citiesPath = path.resolve(__dirname, '../js/locations.js');
  const script = `const D=require(${JSON.stringify(enginePath)}), C=require(${JSON.stringify(citiesPath)}); console.log(JSON.stringify(D.solarDay(C[0], '2026-03-08')));`;
  const result = tz => execFileSync(process.execPath, ['-e', script], { env: { ...process.env, TZ: tz }, encoding: 'utf8' });
  assert.equal(result('UTC'), result('Pacific/Auckland'));
  assert.equal(result('UTC'), result('America/Los_Angeles'));
});
