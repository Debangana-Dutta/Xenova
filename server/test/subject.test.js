const test = require('node:test');
const assert = require('node:assert');
const Subject = require('../models/Subject');
const { createFocusSession } = require('../controllers/productivityController');

test('rejects a session tagged with someone else’s subject', async () => {
  let query;
  Subject.exists = async (q) => { query = q; return null; };
  const res = { status(c) { this.code = c; return this; }, json() {} };
  const id = '0123456789abcdef01234567';
  await createFocusSession({ user: { _id: 'me' }, body: { duration: 25, startTime: 1, endTime: 2, subject: id } }, res, assert.fail);
  assert.strictEqual(res.code, 400);
  assert.deepStrictEqual(query, { _id: id, user: 'me' });
});
