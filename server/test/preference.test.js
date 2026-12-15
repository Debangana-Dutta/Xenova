const test = require('node:test');
const assert = require('node:assert');
const { clean } = require('../controllers/preferenceController');
test('keeps only valid preferences', () => {
  assert.deepStrictEqual(clean({ scene: 'ocean', atmosphere: 'loud', musicVolume: 500, role: 'admin' }), { scene: 'ocean', musicVolume: 100 });
});
test('keeps sound settings and maps old ambience ids', () => {
  assert.deepStrictEqual(clean({ soundOn: true, muted: 'yes', effects: false, ambience: 'crickets' }), { ambience: 'night', soundOn: true, effects: false });
  assert.deepStrictEqual(clean({ ambience: 'ocean', ambienceVolume: -4 }), { ambience: 'ocean', ambienceVolume: 0 });
});
test('keeps the haptic feedback switch only when it is a real boolean', () => {
  assert.deepStrictEqual(clean({ haptics: false }), { haptics: false });
  assert.deepStrictEqual(clean({ haptics: 'off' }), {});
});
