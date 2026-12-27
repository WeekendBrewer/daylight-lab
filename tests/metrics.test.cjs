'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../js/solar.js');
const M = require('../js/metrics.js');
const cities = require('../js/locations.js');

const close = (actual, expected, note = '', tolerance = 1e-6) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${note}: ${actual} versus ${expected}`);
const city = id => {
  const found = cities.find(c => c.id === id);
  assert.ok(found, `Missing location ${id}`);
  return found;
};
const synthetic = (date, intervals) => ({date, dayIntervals: intervals, daylightMinutes: M.total(intervals)});
const components = ['morning', 'work', 'evening', 'weekendWaking', 'other'];
const partitions = ['morning', 'work', 'evening', 'weekend', 'other'];

function checkPartition(schedule, weekend) {
  const r = M.routine(schedule, weekend);
  const union = D.unionIntervals(...partitions.map(k => r[k]));
  close(M.total(union), M.total(r.awake), 'Routine covers waking hours');
  close(partitions.reduce((sum, k) => sum + M.total(r[k]), 0), M.total(r.awake), 'No double counting');
  close(M.total(D.differenceIntervals(union, r.awake)), 0, 'No category extends into sleep');
  for (let i = 0; i < partitions.length; i++) {
    for (let j = i + 1; j < partitions.length; j++) {
      close(M.total(D.intersectIntervals(r[partitions[i]], r[partitions[j]])), 0, 'Categories are disjoint');
    }
  }
}

test('Ordinary weekday schedule has exact before-work, work and after-work windows', () => {
  const r = M.routine({}, false);
  assert.deepEqual(r.awake, [[420, 1380]]);
  assert.deepEqual(r.morning, [[420, 540]]);
  assert.deepEqual(r.work, [[540, 1020]]);
  assert.deepEqual(r.evening, [[1020, 1380]]);
  assert.deepEqual(r.other, []);
  checkPartition({}, false);
});

test('An overnight waking and working schedule is correctly split at midnight', () => {
  const schedule = {wake: 1320, sleep: 840, workStart: 1380, workEnd: 420};
  const r = M.routine(schedule, false);
  assert.deepEqual(r.awake, [[0, 840], [1320, 1440]]);
  assert.deepEqual(r.morning, [[1320, 1380]]);
  assert.deepEqual(r.work, [[0, 420], [1380, 1440]]);
  assert.deepEqual(r.evening, [[420, 840]]);
  checkPartition(schedule, false);
  const d = M.dayStats(synthetic('2026-06-22', [[360, 1080]]), schedule);
  close(d.work, 60);
  close(d.evening, 420);
  close(d.waking, 480);
  assert.equal(d.darkWake, true);
});

test('Work crossing the waking-day boundary does not double-count the midday gap', () => {
  const schedule = {wake: 420, sleep: 1380, workStart: 1200, workEnd: 600};
  const r = M.routine(schedule, false);
  assert.deepEqual(r.work, [[420, 600], [1200, 1380]]);
  assert.deepEqual(r.other, [[600, 1200]]);
  checkPartition(schedule, false);
  const d = M.dayStats(synthetic('2026-06-22', [[360, 1260]]), schedule);
  close(d.work, 240);
  close(d.other, 600);
  close(d.waking, 840);
});

test('A work interval outside waking hours is treated as other waking time without a morning preference score', () => {
  const schedule = {wake: 600, sleep: 1200, workStart: 120, workEnd: 480};
  const r = M.routine(schedule, false);
  assert.deepEqual(r.work, []);
  assert.deepEqual(r.morning, []);
  assert.deepEqual(r.evening, []);
  assert.deepEqual(r.other, r.awake);
  checkPartition(schedule, false);
  const d = M.annualStats([synthetic('2026-06-22', [[360, 1260]])], schedule);
  close(d.other, 600);
  close(d.waking, 600);
  close(d.score, 0);
});

test('Weekend override changes waking hours and removes weekday work categories', () => {
  const schedule = {weekendWake: 600, weekendSleep: 1320, weekendEnabled: true};
  const r = M.routine(schedule, true);
  assert.deepEqual(r.awake, [[600, 1320]]);
  assert.deepEqual(r.weekend, r.awake);
  assert.deepEqual(r.work, []);
  const d = M.dayStats(synthetic('2026-06-21', [[360, 1080]]), schedule);
  close(d.weekendWaking, 480);
  close(d.waking, 480);
  close(d.morning + d.work + d.evening + d.other, 0);
  assert.equal(d.hourAfterWork, false);
  checkPartition(schedule, true);
});

test('Disabling the weekend override keeps weekends free while using weekday wake/sleep', () => {
  const schedule = {wake: 420, sleep: 1380, weekendWake: 600, weekendSleep: 1320, weekendEnabled: false};
  const r = M.routine(schedule, true);
  assert.deepEqual(r.weekend, [[420, 1380]]);
  assert.deepEqual(r.work, []);
  const d = M.dayStats(synthetic('2026-06-21', [[360, 1080]]), schedule);
  close(d.weekendWaking, 660);
  checkPartition(schedule, true);
});

test('Weekend/weekday detection uses the selected date independent of the host time zone', () => {
  const sun = synthetic('2026-06-21', [[0, 1440]]);
  const mon = synthetic('2026-06-22', [[0, 1440]]);
  assert.equal(M.dayStats(sun, {}).weekend, true);
  assert.equal(M.dayStats(mon, {}).weekend, false);
  assert.equal(M.dayStats(sun, {}, true).weekend, false);
});

test('Sunrise is included and sunset excluded in wake-time daylight classification', () => {
  const day = synthetic('2026-06-22', [[420, 1140]]);
  assert.equal(M.dayStats(day, {wake: 420}).darkWake, false);
  assert.equal(M.dayStats(day, {wake: 419}).darkWake, true);
  assert.equal(M.dayStats(day, {wake: 1140, sleep: 300}).darkWake, true);
});

test('A one-hour clock shift redistributes equal daylight without manufacturing daylight', () => {
  const baseline = [synthetic('2026-06-22', [[420, 1140]])];
  const scenario = [synthetic('2026-06-22', [[480, 1200]])];
  const c = M.compare(baseline, scenario, {});
  close(c.delta.morning, -60);
  close(c.delta.work, 0);
  close(c.delta.evening, 60);
  close(c.delta.waking, 0);
  close(c.delta.daylight, 0);
  close(c.delta.score, 0);
});

test('Waking gains are offset by sleeping losses when total daylight stays constant', () => {
  const base = synthetic('2026-06-22', [[360, 1080]]);
  const shift = synthetic('2026-06-22', [[420, 1140]]);
  const a = M.dayStats(base, {}), b = M.dayStats(shift, {});
  close(b.waking - a.waking, 60);
  close((b.daylight - b.waking) - (a.daylight - a.waking), -60);
  close((b.waking - a.waking) + ((b.daylight - b.waking) - (a.daylight - a.waking)), 0);
});

test('Polar day exposes the complete waking interval and polar night exposes none', () => {
  for (const schedule of [{}, {wake: 1320, sleep: 840, workStart: 1380, workEnd: 420}]) {
    const full = M.dayStats(synthetic('2026-06-22', [[0, 1440]]), schedule);
    const dark = M.dayStats(synthetic('2026-12-21', []), schedule);
    close(full.waking, M.total(M.routine(schedule, false).awake));
    close(dark.waking, 0);
    assert.equal(full.darkWake, false);
    assert.equal(dark.darkWake, true);
  }
});

test('Arbitrary overnight partitions remain exhaustive and mutually exclusive', () => {
  const schedules = [
    {wake: 1320, sleep: 840, workStart: 540, workEnd: 1020},
    {wake: 15, sleep: 1410, workStart: 1380, workEnd: 60},
    {wake: 1380, sleep: 90, workStart: 1410, workEnd: 30},
    {wake: 450, sleep: 1215, workStart: 480, workEnd: 900},
    {wake: 480, sleep: 480, workStart: 540, workEnd: 1020},
    {wake: 420, sleep: 1380, workStart: 0, workEnd: 0}
  ];
  for (const schedule of schedules) {
    checkPartition(schedule, false);
    checkPartition({...schedule, weekendWake: schedule.wake, weekendSleep: schedule.sleep}, true);
    const d = M.dayStats(synthetic('2026-06-22', [[0, 120], [360, 1140], [1380, 1440]]), schedule);
    close(components.reduce((sum, k) => sum + d[k], 0), d.waking);
    assert.ok(d.waking >= 0 && d.waking <= d.daylight);
  }
});

test('Preference weights change only the score, not exposure totals', () => {
  const days = [synthetic('2026-06-22', [[420, 1140]]), synthetic('2026-06-21', [[420, 1140]])];
  const a = M.annualStats(days, {morningWeight: 1, eveningWeight: 1});
  const b = M.annualStats(days, {morningWeight: 0.5, eveningWeight: 2});
  for (const key of [...components, 'waking', 'daylight', 'darkWakes', 'afterWorkDays']) close(a[key], b[key], key);
  close(b.score, b.morning * 0.5 + b.evening * 2 + b.weekendWaking);
});

test('Year and month totals include leap day and conserve the annual exposure partition', () => {
  for (const year of [2024, 2026]) {
    const days = Array.from({length: D.daysInYear(year)}, (_, i) => synthetic(D.dateFromDay(year, i), [[420, 1140]]));
    const stats = M.annualStats(days, {});
    close(stats.workdays + stats.weekendDays, D.daysInYear(year));
    close(stats.daylight, D.daysInYear(year) * 720);
    close(stats.months[1].daylight, (year === 2024 ? 29 : 28) * 720);
    close(components.reduce((sum, key) => sum + stats[key], 0), stats.waking);
    for (const key of [...components, 'waking', 'daylight']) {
      close(stats.months.reduce((sum, month) => sum + month[key], 0), stats[key], `Monthly ${key}`);
    }
  }
});

test('Real annual solar cycles conserve total daylight across clock policies and schedule partitions', () => {
  const year = 2026;
  const schedules = [{}, {wake: 1320, sleep: 840, workStart: 1380, workEnd: 420, weekendWake: 1260, weekendSleep: 780}];
  for (const id of ['orlando', 'tromso']) {
    const loc = city(id);
    const base = D.annual(loc, year, 'standard');
    for (const [policy, customShift] of [['observed', 60], ['daylight', 60], ['custom', -45]]) {
      const scenario = D.annual(loc, year, policy, customShift);
      for (const schedule of schedules) {
        const c = M.compare(base, scenario, schedule);
        close(c.delta.daylight, 0, `${id}/${policy} total daylight`, 1e-5);
        close(components.reduce((sum, key) => sum + c.delta[key], 0), c.delta.waking, `${id}/${policy} waking delta`, 1e-5);
        for (const stats of [c.baseline, c.scenario]) {
          close(components.reduce((sum, key) => sum + stats[key], 0), stats.waking, `${id}/${policy} partition`, 1e-5);
          assert.ok(stats.waking >= 0 && stats.waking <= stats.daylight + 1e-5);
          assert.ok(stats.darkWakes >= 0 && stats.darkWakes <= D.daysInYear(year));
          assert.ok(stats.afterWorkDays >= 0 && stats.afterWorkDays <= stats.workdays);
        }
      }
    }
  }
});

test('Midnight-wrapping daylight and fractional clock shifts preserve exposure accounting', () => {
  for (const id of ['reykjavik', 'kathmandu', 'lord-howe', 'auckland']) {
    const loc = city(id);
    for (const date of ['2026-01-01', '2026-06-21', '2026-12-31']) {
      for (const policy of ['standard', 'observed', 'daylight', 'custom']) {
        const d = D.solarDay(loc, date, policy, 45);
        close(M.total(d.dayIntervals), d.daylightMinutes, `${id}/${date}/${policy} interval length`, 1e-5);
        const s = M.dayStats(d, {wake: 1320, sleep: 840, workStart: 1380, workEnd: 420});
        close(components.reduce((sum, key) => sum + s[key], 0), s.waking, 'Overnight exposure', 1e-5);
      }
    }
  }
});
