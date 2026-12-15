const test = require('node:test');
const assert = require('node:assert');
const build = require('../utils/heatmap');
const s = (endTime, duration = 25) => ({ endTime, duration });

test('groups by local day, counts streaks across years', () => {
  const r = build([s('2025-12-31T10:00:00Z'), s('2026-01-01T10:00:00Z'), s('2026-01-01T20:00:00Z', 30), s('2026-03-05T10:00:00Z')],
    2026, 'Asia/Kolkata', new Date('2026-03-06T05:00:00Z'));
  assert.deepStrictEqual(Object.keys(r.days), ['2026-01-02', '2026-01-01', '2026-03-05'].sort());
  assert.strictEqual(r.longestStreak, 3);
  assert.strictEqual(r.currentStreak, 1);
  assert.strictEqual(r.totalMinutes, 80);
  assert.strictEqual(r.totalStudyDays, 4);
});
