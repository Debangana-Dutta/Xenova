// End-to-end API tests against a RUNNING server and a real (isolated) MongoDB.
// Usage: API=http://localhost:5001/api MONGO_URI=mongodb://127.0.0.1:27017/xenova_test_isolated node --test tools/testing/api.integration.test.js
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const mongoose = require(path.join(__dirname, '../../node_modules/mongoose'));
const User = require('../../server/models/User');

const API = process.env.API || 'http://localhost:5001/api';
if (!/test/i.test(process.env.MONGO_URI || '')) throw new Error('MONGO_URI must name a test database');

function client() {
  let cookie = '';
  const call = async (method, url, body) => {
    const res = await fetch(API + url, { method, headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) }, body: body && JSON.stringify(body) });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
    let data = null; try { data = await res.json(); } catch { /* empty */ }
    return { status: res.status, data };
  };
  return { get: (u) => call('GET', u), post: (u, b) => call('POST', u, b), put: (u, b) => call('PUT', u, b), del: (u) => call('DELETE', u) };
}
const email = `qa-${Date.now()}@test.local`;
const me = client();

test.before(async () => { await mongoose.connect(process.env.MONGO_URI); });
test.after(async () => { await mongoose.disconnect(); });

test('auth: validation, register, me, logout, login, protected routes', async () => {
  assert.strictEqual((await me.post('/auth/register', { name: 'QA', email: 'not-an-email', password: 'secret123' })).status, 400);
  assert.strictEqual((await me.post('/auth/register', { name: 'QA', email, password: '123' })).status, 400);
  const r = await me.post('/auth/register', { name: 'QA Tester', email, password: 'secret123' });
  assert.strictEqual(r.status, 201);
  assert.strictEqual((await me.get('/auth/me')).data.user.email, email);
  assert.strictEqual((await me.post('/auth/register', { name: 'QA', email, password: 'secret123' })).status, 400, 'duplicate email rejected');
  assert.strictEqual((await me.post('/auth/logout')).status, 200);
  assert.strictEqual((await me.get('/auth/me')).status, 401, 'session cleared on logout');
  assert.strictEqual((await me.get('/finance/summary')).status, 401, 'protected without a session');
  assert.strictEqual((await me.post('/auth/login', { email, password: 'wrong-pass' })).status, 401);
  assert.strictEqual((await me.post('/auth/login', { email, password: 'secret123' })).status, 200);
  assert.strictEqual((await me.get('/auth/me')).status, 200);
  const upd = await me.put('/auth/me', { name: 'QA Renamed', monthlyBudget: 5000 });
  assert.strictEqual(upd.data.user.monthlyBudget, 5000);
});

test('finance: create, list, filter, search (regex-safe), update, delete, summary maths', async () => {
  const today = new Date().toISOString().slice(0, 10);
  const inc = await me.post('/finance/transactions', { title: 'Scholarship', amount: 3000, type: 'income', category: 'Education', date: today });
  const e1 = await me.post('/finance/transactions', { title: 'Lunch (canteen)', amount: 120.5, type: 'expense', category: 'Food', date: today });
  const e2 = await me.post('/finance/transactions', { title: 'Bus pass', amount: 400, type: 'expense', category: 'Transport', date: today });
  assert.strictEqual(inc.status, 201); assert.strictEqual(e1.status, 201); assert.strictEqual(e2.status, 201);
  assert.strictEqual((await me.post('/finance/transactions', { title: 'x', type: 'expense' })).status, 400, 'missing amount rejected');
  assert.strictEqual((await me.get('/finance/transactions')).data.transactions.length, 3);
  assert.strictEqual((await me.get('/finance/transactions?type=expense')).data.transactions.length, 2);
  assert.strictEqual((await me.get('/finance/transactions?category=Food')).data.transactions.length, 1);
  assert.strictEqual((await me.get('/finance/transactions?search=' + encodeURIComponent('(canteen)'))).data.transactions.length, 1, 'regex characters are matched literally');
  assert.strictEqual((await me.get('/finance/transactions?search=' + encodeURIComponent('(a+)+$'))).status, 200);
  const id = e2.data.transaction._id;
  const up = await me.put(`/finance/transactions/${id}`, { amount: 450, category: 'Transport' });
  assert.strictEqual(up.status, 200); assert.strictEqual(up.data.transaction.amount, 450);
  let s = (await me.get('/finance/summary')).data;
  assert.strictEqual(s.totalIncome, 3000); assert.strictEqual(s.totalExpenses, 570.5); assert.strictEqual(s.balance, 2429.5);
  assert.strictEqual(s.monthlyBudget, 5000); assert.strictEqual(s.remainingBudget, 4429.5);
  assert.deepStrictEqual(s.spendingByCategory.map((c) => c.category).sort(), ['Food', 'Transport']);
  assert.strictEqual((await me.del(`/finance/transactions/${id}`)).status, 200);
  s = (await me.get('/finance/summary')).data;
  assert.strictEqual(s.totalExpenses, 120.5);
});

test('calendar: subjects and study blocks add, edit, reschedule, complete, delete', async () => {
  const sub = await me.post('/productivity/subjects', { name: 'Physics', examDate: '2027-01-20' });
  assert.ok([200, 201].includes(sub.status));
  const subjectId = (sub.data.subject || sub.data)._id;
  const b = await me.post('/productivity/blocks', { title: 'Optics revision', subject: subjectId, date: '2026-12-20', time: '18:00', minutes: 60 });
  assert.ok([200, 201].includes(b.status));
  const blockId = (b.data.block || b.data)._id;
  const r = await me.put(`/productivity/blocks/${blockId}`, { date: '2026-12-22', time: '09:30', minutes: 90, title: 'Optics revision' });
  assert.strictEqual(r.status, 200);
  const done = await me.put(`/productivity/blocks/${blockId}`, { done: true });
  assert.strictEqual(done.status, 200);
  const list = (await me.get('/productivity/blocks')).data.blocks;
  const saved = list.find((x) => x._id === blockId);
  assert.strictEqual(saved.date, '2026-12-22'); assert.strictEqual(saved.time, '09:30'); assert.strictEqual(saved.done, true);
  assert.strictEqual((await me.del(`/productivity/blocks/${blockId}`)).status, 200);
  assert.ok(!(await me.get('/productivity/blocks')).data.blocks.some((x) => x._id === blockId));
});

test('preferences: sound, theme and scene settings persist; junk is dropped', async () => {
  const r = await me.put('/productivity/preferences', { theme: 'light', scene: 'ocean', soundOn: true, muted: false, effects: false, ambience: 'ocean', ambienceVolume: 35, animate: false, role: 'admin' });
  assert.strictEqual(r.status, 200);
  const p = (await me.get('/productivity/preferences')).data.preferences;
  assert.strictEqual(p.theme, 'light'); assert.strictEqual(p.scene, 'ocean'); assert.strictEqual(p.soundOn, true);
  assert.strictEqual(p.effects, false); assert.strictEqual(p.animate, false); assert.strictEqual(p.ambienceVolume, 35);
  assert.strictEqual(p.role, undefined);
});

test('focus: an unverified session earns nothing; growth rewards and characters', async () => {
  const id = `qa-${Date.now()}`;
  await me.post('/productivity/timer', { clientId: id, action: 'start', minutes: 25 });
  const now = new Date();
  const s = await me.post('/productivity/focus-sessions', { clientId: id, duration: 25, sessionType: 'focus', startTime: new Date(now - 25 * 60000).toISOString(), endTime: now.toISOString(), completed: true });
  assert.strictEqual(s.status, 201);
  assert.strictEqual(s.data.verified, false, 'the server did not see this timer run, so no rewards');
  const again = await me.post('/productivity/focus-sessions', { clientId: id, duration: 25, sessionType: 'focus', startTime: new Date(now - 25 * 60000).toISOString(), endTime: now.toISOString() });
  assert.strictEqual(again.status, 200, 'a retried session is not saved twice');
  let g = (await me.get('/productivity/growth?tz=UTC')).data;
  assert.strictEqual(g.stats.sessions, 0); assert.ok(!g.earned['days-1']);
  assert.strictEqual((await me.post('/productivity/growth/discover', { item: 'seed' })).status, 403, 'locked until a real study day');
  assert.strictEqual((await me.put('/productivity/growth', { character: 'rosa' })).status, 400, 'retired characters cannot be chosen');
  assert.strictEqual((await me.put('/productivity/growth', { character: 'yuki' })).status, 200);
  g = (await me.get('/productivity/growth?tz=UTC')).data;
  assert.strictEqual(g.character, 'yuki');
  assert.strictEqual((await me.put('/productivity/growth', { garden: { x: 40, y: 80 }, world: 'mountain', position: 12.5 })).status, 200);
  g = (await me.get('/productivity/growth?tz=UTC')).data;
  assert.deepStrictEqual(g.garden, { x: 40, y: 80 }); assert.strictEqual(g.world, 'mountain'); assert.strictEqual(g.position, 12.5);
  assert.strictEqual((await me.put('/productivity/growth', { garden: { x: 400, y: 80 } })).status, 400, 'out-of-bounds position rejected');
});

test('legacy: a saved retired character is shown as Haru without changing stored data', async () => {
  await User.updateOne({ email }, { $set: { 'growth.character': 'celeste' } });
  const g = (await me.get('/productivity/growth?tz=UTC')).data;
  assert.strictEqual(g.character, 'haru');
  const raw = await User.findOne({ email }).lean();
  assert.strictEqual(raw.growth.character, 'celeste', 'stored value untouched');
});

test('growth: discoveries are idempotent and respect locks (seeded verified sessions)', async () => {
  const user = await User.findOne({ email }).lean();
  const FocusSession = require('../../server/models/FocusSession');
  const end = new Date(Date.now() - 2 * 86400000);
  await FocusSession.create({ user: user._id, duration: 25, sessionType: 'focus', completed: true, manual: false, startTime: new Date(end - 25 * 60000), endTime: end, clientId: `qa-fixture-${Date.now()}` });
  let g = (await me.get('/productivity/growth?tz=UTC')).data;
  assert.ok(g.earned['days-1'], 'one verified day earns the first achievement');
  const first = await me.post('/productivity/growth/discover', { item: 'seed' });
  assert.strictEqual(first.status, 200);
  g = (await me.get('/productivity/growth?tz=UTC')).data;
  const when = g.discovered.seed;
  await me.post('/productivity/growth/discover', { item: 'seed' });
  g = (await me.get('/productivity/growth?tz=UTC')).data;
  assert.strictEqual(g.discovered.seed, when, 'no duplicate reward');
  assert.strictEqual((await me.post('/productivity/growth/discover', { item: 'fountain' })).status, 403);
  assert.strictEqual((await me.post('/productivity/growth/discover', { item: 'm-camp-done' })).status, 403, 'activity needs the visit first');
  assert.strictEqual((await me.post('/productivity/growth/discover', { item: 'nonsense' })).status, 400);
});

test('dashboard data: summary, heatmap and focus history load', async () => {
  assert.strictEqual((await me.get('/productivity/summary')).status, 200);
  assert.strictEqual((await me.get('/productivity/heatmap?year=2026&tz=UTC')).status, 200);
  assert.ok(Array.isArray((await me.get('/productivity/focus-sessions')).data.sessions));
});
