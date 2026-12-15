const test = require('node:test');
const assert = require('node:assert');
const StudyBlock = require('../models/StudyBlock');
const { update } = require('../controllers/blockController');

test('updates are scoped to the owner', async () => {
  let query;
  StudyBlock.findOneAndUpdate = async (q) => { query = q; return null; };
  const res = { status(c) { this.code = c; return this; }, json() {} };
  await update({ user: { _id: 'me' }, params: { id: 'b1' }, body: { done: true } }, res, assert.fail);
  assert.deepStrictEqual(query, { _id: 'b1', user: 'me' });
  assert.strictEqual(res.code, 404);
});
