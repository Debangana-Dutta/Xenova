const test = require('node:test');
const assert = require('node:assert');
const { evaluate } = require('../utils/growth');
test('counts distinct days apart from streaks', () => {
  const at = (d) => ({ endTime: `2026-01-${d}T10:00:00Z`, duration: 25 });
  const { stats, earned } = evaluate([at('01'), at('01'), at('03'), at('05')], 'UTC');
  assert.strictEqual(stats.days, 3);
  assert.strictEqual(stats.streak, 1);
  assert.ok(earned['days-3'] && !earned['streak-3']);
});
