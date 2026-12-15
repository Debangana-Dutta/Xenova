const test = require('node:test');
const assert = require('node:assert');
const { completedAt, apply } = require('../utils/sessionRules');

test('only real elapsed server time completes a timer', () => {
  const start = Date.parse('2026-12-14T10:00:00Z');
  const run = { minutes: 25, activeMs: 0, runningSince: new Date(start) };
  assert.strictEqual(completedAt(run, start + 60000), null);
  assert.strictEqual(completedAt(run, start + 90 * 86400000), start + 25 * 60000);
  const paused = { ...run, ...apply(run, 'pause', start + 10 * 60000) };
  assert.strictEqual(completedAt(paused, start + 5 * 3600000), null);
});
