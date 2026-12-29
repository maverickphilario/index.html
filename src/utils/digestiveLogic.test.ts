import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeAdditionalNote,
  buildHeatmapDays,
  combineDateAndTime,
  computeDefaultEndTime,
  computeReminderState,
  computeSmartFeedback,
  computeStats,
  filterRecords,
  formatClockWIB,
  formatDateTimeID,
  formatDurationLabel,
  formatLitersID,
  generateSmartCheckinAnalysis,
  getDateOnlyID,
  getDayNameID,
  getLocalDateKey,
  getTimeRangeID,
  msUntilNextLocalMidnight,
} from './digestiveLogic';
import type { BabRecord } from '../types/tracker';

test('Indonesian date and time formatters return readable values without crashing', () => {
  const sample = '2026-12-28T07:25'; // Monday
  assert.equal(getDayNameID(sample), 'Senin');
  assert.equal(getDateOnlyID(sample), '28 Des 2026');
  assert.equal(formatClockWIB('07:25'), '07:25 WIB');
  assert.equal(formatDurationLabel('07:25', '07:35'), '10 menit');
  assert.equal(formatDurationLabel('23:55', '00:10'), '15 menit');
  assert.equal(formatDurationLabel('08:00', '09:30'), '1 jam 30 mnt');
  assert.equal(computeDefaultEndTime('23:55', 10), '00:05');
  assert.equal(combineDateAndTime('2026-12-28', '08:15'), '2026-12-28T08:15');
  assert.match(formatDateTimeID(sample), /Senin, 28 Des 2026 · 07:25 WIB/);
  assert.equal(
    getTimeRangeID({ dateTime: sample, timeStart: '07:25', timeEnd: '07:35' }),
    '07:25 WIB – 07:35 WIB (10 menit)'
  );
  assert.equal(formatLitersID(1.5), '1,5 L');
  assert.equal(formatLitersID(2.0), '2 L');
  assert.equal(formatLitersID(2.25), '2,25 L');
});

test('analyzeAdditionalNote detects pain, fiber habits, and Bristol fallback', () => {
  const pain = analyzeAdditionalNote('Agak nyeri dan keras saat mengejan', 2);
  assert.equal(pain.hasNote, true);
  assert.ok(pain.tags.some((t) => t.tone === 'alert'));

  const good = analyzeAdditionalNote('Lancar banget setelah minum air hangat dan makan pepaya', 4);
  assert.ok(good.tags.some((t) => t.tone === 'positive'));

  const empty = analyzeAdditionalNote('   ', 4);
  assert.equal(empty.hasNote, false);
  assert.equal(empty.tags.length, 0);

  const fallbackHard = analyzeAdditionalNote('Biasa saja', 1);
  assert.equal(fallbackHard.tags[0]?.label, 'Pada feses keras');
});

test('generateSmartCheckinAnalysis scores healthy vs risky habits appropriately', () => {
  const records: BabRecord[] = [
    {
      id: '1',
      dateTime: '2026-12-28T07:00',
      timeStart: '07:00',
      timeEnd: '07:08',
      type: 4,
      color: 'Cokelat Normal',
      note: 'Lancar',
      createdAt: '2026-12-28T07:08',
    },
  ];
  const nowMs = new Date('2026-12-28T10:00').getTime();

  const healthy = generateSmartCheckinAnalysis(
    ['Salad', 'Nasi merah'],
    2.5,
    'Ya',
    'Tidak ada',
    records,
    nowMs
  );
  assert.ok(healthy.score >= 85);
  assert.equal(healthy.label, 'Sangat Baik!');
  assert.equal(healthy.actions.length, 3);

  const risky = generateSmartCheckinAnalysis(
    ['Indomie', 'Junk food'],
    0.5,
    'Belum',
    'Kembung',
    records,
    nowMs
  );
  assert.ok(risky.score < 50);
  assert.match(risky.actions[0], /Tambah minum/);
});

test('computeStats, computeReminderState, computeSmartFeedback, filterRecords, and buildHeatmapDays work accurately', () => {
  const now = new Date('2026-12-28T12:00');
  const records: BabRecord[] = [
    {
      id: 'a',
      dateTime: '2026-12-28T07:00',
      timeStart: '07:00',
      timeEnd: '07:07',
      type: 4,
      color: 'Cokelat Normal',
      note: 'Lancar dan lega',
      createdAt: '2026-12-28T07:07',
    },
    {
      id: 'b',
      dateTime: '2026-12-26T08:00',
      timeStart: '08:00',
      timeEnd: '08:10',
      type: 4,
      color: 'Cokelat Normal',
      note: '',
      createdAt: '2026-12-26T08:10',
    },
    {
      id: 'c',
      dateTime: '2026-11-10T09:00',
      timeStart: '09:00',
      timeEnd: '09:08',
      type: 2,
      color: 'Cokelat Tua',
      note: 'Keras',
      createdAt: '2026-11-10T09:08',
    },
  ];

  const stats = computeStats(records, now);
  assert.equal(stats.countToday, 1);
  assert.equal(stats.countWeek, 2);
  assert.equal(stats.countMonth, 2);
  assert.equal(stats.countYear, 3);
  assert.equal(stats.topTypeValue, 4);
  assert.equal(stats.monthlyCounts[11], 2);
  assert.equal(stats.monthlyCounts[10], 1);

  const healthyReminder = computeReminderState(records, 'Rina', now.getTime());
  assert.equal(healthyReminder.status, 'healthy');

  const overdueReminder = computeReminderState(
    [records[2]],
    'Rina',
    new Date('2026-11-15T10:00').getTime()
  );
  assert.equal(overdueReminder.status, 'overdue');
  assert.equal(overdueReminder.daysSinceLast, 5);

  const feedback = computeSmartFeedback(records, stats.countMonth, stats.countWeek, now);
  assert.equal(feedback.tone, 'ideal');

  assert.equal(filterRecords(records, 'month', '', 'all', now).length, 2);
  assert.equal(filterRecords(records, 'all', 'keras', 'all', now).length, 1);
  assert.equal(filterRecords(records, 'all', '', 'Ideal', now).length, 2);

  const heatmap = buildHeatmapDays(records, 7, now);
  assert.equal(heatmap.length, 7);
  assert.equal(heatmap[heatmap.length - 1].isToday, true);
  assert.equal(heatmap[heatmap.length - 1].count, 1);
});

test('date rollover helpers and statistics transition cleanly from Dec 31 2026 to Jan 1 2027', () => {
  const newYearsEve = new Date(2026, 11, 31, 23, 59, 0, 0);
  const newYearsDay = new Date(2027, 0, 1, 0, 5, 0, 0);

  assert.equal(getLocalDateKey(newYearsEve), '2026-12-31');
  assert.equal(getLocalDateKey(newYearsDay), '2027-01-01');

  const msLeft = msUntilNextLocalMidnight(newYearsEve);
  assert.equal(msLeft, 61_000);

  const records: BabRecord[] = [
    {
      id: 'dec2026',
      dateTime: '2026-12-31T21:00',
      timeStart: '21:00',
      timeEnd: '21:05',
      type: 4,
      color: 'Cokelat Normal',
      note: '',
      createdAt: '2026-12-31T21:05',
    },
    {
      id: 'jan2027',
      dateTime: '2027-01-01T00:04',
      timeStart: '00:04',
      timeEnd: '00:09',
      type: 3,
      color: 'Cokelat Normal',
      note: '',
      createdAt: '2027-01-01T00:09',
    },
  ];

  const stats2026 = computeStats([records[0]], newYearsEve);
  assert.equal(stats2026.countYear, 1);
  assert.equal(stats2026.countMonth, 1);
  assert.equal(stats2026.monthlyCounts[11], 1);

  const stats2027 = computeStats(records, newYearsDay);
  assert.equal(stats2027.countYear, 1);
  assert.equal(stats2027.countMonth, 1);
  assert.equal(stats2027.countToday, 1);
  assert.equal(stats2027.countWeek, 2);
  assert.equal(stats2027.monthlyCounts[0], 1);
  assert.equal(stats2027.monthlyCounts[11], 0);

  const heatmap2027 = buildHeatmapDays(records, 28, newYearsDay);
  assert.equal(heatmap2027.length, 28);
  assert.equal(heatmap2027[heatmap2027.length - 1].dateKey, '2027-01-01');
  assert.equal(heatmap2027[heatmap2027.length - 1].isToday, true);
  assert.equal(heatmap2027[heatmap2027.length - 2].dateKey, '2026-12-31');
  assert.equal(heatmap2027[heatmap2027.length - 2].count, 1);
});

