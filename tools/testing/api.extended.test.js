// Extended API tests against a RUNNING server and a real (isolated) MongoDB:
// session check, subjects + topics + study logging, activities with
// certificate upload, password change, and strict per-user data isolation.
// Usage: API=http://localhost:5001/api MONGO_URI=mongodb://127.0.0.1:27017/xenova_test_isolated node --test tools/testing/api.extended.test.js
const test = require('node:test');
const assert = require('node:assert');

const API = process.env.API || 'http://localhost:5001/api';
if (!/test/i.test(process.env.MONGO_URI || '')) throw new Error('MONGO_URI must name a test database');

function client() {
  let cookie = '';
  const call = async (method, url, body, form) => {
    const headers = { ...(cookie && { Cookie: cookie }) };
    if (!form) headers['Content-Type'] = 'application/json';
    const res = await fetch(API + url, { method, headers, body: form || (body && JSON.stringify(body)) });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
    let data = null; try { data = await res.json(); } catch { /* empty */ }
    return { status: res.status, data };
  };
  return {
    get: (u) => call('GET', u), post: (u, b) => call('POST', u, b), put: (u, b) => call('PUT', u, b), del: (u) => call('DELETE', u),
    form: (m, u, f) => call(m, u, null, f), cookie: () => cookie,
  };
}
const stamp = Date.now();
const alice = client();
const bob = client();
const ids = {};
const one = (d, key) => (d && (d[key] || d)) || {};

test('session endpoint: null when signed out, the user when signed in', async () => {
  const anon = await client().get('/auth/session');
  assert.strictEqual(anon.status, 200);
  assert.strictEqual(anon.data.user, null);
  assert.strictEqual((await alice.post('/auth/register', { name: 'Alice QA', email: `alice-${stamp}@test.local`, password: 'secret123' })).status, 201);
  assert.strictEqual((await bob.post('/auth/register', { name: 'Bob QA', email: `bob-${stamp}@test.local`, password: 'secret123' })).status, 201);
  const s = await alice.get('/auth/session');
  assert.strictEqual(s.status, 200);
  assert.strictEqual(s.data.user.email, `alice-${stamp}@test.local`);
  assert.strictEqual(s.data.user.password, undefined, 'no password hash in the response');
  const bad = client();
  const r = await fetch(API + '/auth/session', { headers: { Cookie: 'token=not-a-real-jwt' } });
  assert.strictEqual(r.status, 200); assert.strictEqual((await r.json()).user, null, 'an invalid token is treated as signed out');
  assert.ok(bad);
});

test('subjects: create, validate, edit, topics, delete', async () => {
  assert.strictEqual((await alice.post('/productivity/subjects', { priority: 'high' })).status, 400, 'name is required');
  const c = await alice.post('/productivity/subjects', { name: 'Data structures', priority: 'high', targetHours: 20, examDate: '2027-01-15' });
  assert.ok([200, 201].includes(c.status));
  const s = one(c.data, 'subject'); ids.subject = s._id;
  const e = await alice.put(`/productivity/subjects/${s._id}`, { name: 'Data structures & algorithms', priority: 'medium', targetHours: 24 });
  assert.strictEqual(e.status, 200);
  let list = (await alice.get('/productivity/subjects')).data.subjects;
  let got = list.find((x) => x._id === s._id);
  assert.strictEqual(got.name, 'Data structures & algorithms'); assert.strictEqual(got.priority, 'medium'); assert.strictEqual(got.targetHours, 24);
  // topics: add three, advance one, remove one
  await alice.put(`/productivity/subjects/${s._id}`, { topics: [{ title: 'Arrays' }, { title: 'Trees' }, { title: 'Graphs' }] });
  got = (await alice.get('/productivity/subjects')).data.subjects.find((x) => x._id === s._id);
  assert.strictEqual(got.topics.length, 3); assert.ok(got.topics.every((t) => t.status === 'not_started'));
  const topics = got.topics.map((t) => (t.title === 'Arrays' ? { ...t, status: 'completed' } : t.title === 'Trees' ? { ...t, status: 'in_progress' } : t)).filter((t) => t.title !== 'Graphs');
  assert.strictEqual((await alice.put(`/productivity/subjects/${s._id}`, { topics })).status, 200);
  got = (await alice.get('/productivity/subjects')).data.subjects.find((x) => x._id === s._id);
  assert.deepStrictEqual(got.topics.map((t) => [t.title, t.status]), [['Arrays', 'completed'], ['Trees', 'in_progress']]);
  // a throwaway subject to delete
  const d = one((await alice.post('/productivity/subjects', { name: 'Temp' })).data, 'subject');
  assert.strictEqual((await alice.del(`/productivity/subjects/${d._id}`)).status, 200);
  list = (await alice.get('/productivity/subjects')).data.subjects;
  assert.ok(!list.some((x) => x._id === d._id), 'deleted subject is gone');
});

test('study logging: a manual session adds to the subject but earns no growth rewards', async () => {
  const end = new Date(); const start = new Date(end - 45 * 60000);
  const r = await alice.post('/productivity/focus-sessions', { subject: ids.subject, duration: 45, sessionType: 'focus', completed: true, manual: true,
    startTime: start.toISOString(), endTime: end.toISOString(), clientId: `manual-${stamp}` });
  assert.ok([200, 201].includes(r.status), `status ${r.status}`);
  const s = (await alice.get('/productivity/subjects')).data.subjects.find((x) => x._id === ids.subject);
  assert.strictEqual(s.minutes, 45, 'subject minutes include the logged session');
  const again = await alice.post('/productivity/focus-sessions', { subject: ids.subject, duration: 45, sessionType: 'focus', completed: true, manual: true,
    startTime: start.toISOString(), endTime: end.toISOString(), clientId: `manual-${stamp}` });
  assert.ok([200, 201, 409].includes(again.status));
  const s2 = (await alice.get('/productivity/subjects')).data.subjects.find((x) => x._id === ids.subject);
  assert.strictEqual(s2.minutes, 45, 'the same clientId is not counted twice');
  const g = (await alice.get('/productivity/growth?tz=Asia/Kolkata')).data;
  assert.ok(!g.earned['days-1'], 'manual time does not unlock rewards');
});

test('calendar block, finance and activity data for isolation checks', async () => {
  const b = await alice.post('/productivity/blocks', { title: 'Revise trees', subject: ids.subject, date: '2026-12-20', time: '18:00', minutes: 60 });
  ids.block = one(b.data, 'block')._id;
  const t = await alice.post('/finance/transactions', { title: 'Textbook', amount: 900, type: 'expense', category: 'Education', date: '2026-12-10' });
  ids.tx = one(t.data, 'transaction')._id;
  const f = new FormData();
  f.append('title', 'Campus hackathon'); f.append('activityType', 'Hackathon'); f.append('date', '2026-12-05'); f.append('status', 'completed');
  // a real 1x1 PNG as the certificate
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  f.append('certificate', new Blob([png], { type: 'image/png' }), 'certificate.png');
  const a = await alice.form('POST', '/productivity/activities', f);
  assert.ok([200, 201].includes(a.status), `activity status ${a.status} ${JSON.stringify(a.data)}`);
  const act = one(a.data, 'activity'); ids.activity = act._id;
  assert.ok(ids.block && ids.tx && ids.activity);
  // the certificate is stored and served
  assert.ok(/^\/uploads\/.+\.png$/.test(act.certificatePath || ''), `certificate recorded (${act.certificatePath})`);
  ids.cert = act.certificatePath;
  // a disallowed file type is rejected
  const bad = new FormData();
  bad.append('title', 'Bad file'); bad.append('activityType', 'Other'); bad.append('date', '2026-12-06');
  bad.append('certificate', new Blob(['#!/bin/sh\necho hi'], { type: 'text/x-sh' }), 'evil.sh');
  const rb = await alice.form('POST', '/productivity/activities', bad);
  assert.strictEqual(rb.status, 400, `script upload rejected as a client error (status ${rb.status})`);
  assert.match(rb.data.message, /PDF, PNG, JPG and WEBP/);
  // the certificate file is really served
  const served = await fetch(API.replace(/\/api$/, '') + ids.cert);
  assert.strictEqual(served.status, 200); assert.match(served.headers.get('content-type') || '', /image\/png/);
  // update status and list
  const up = new FormData(); up.append('status', 'ongoing'); up.append('title', 'Campus hackathon'); up.append('activityType', 'Hackathon'); up.append('date', '2026-12-05');
  assert.strictEqual((await alice.form('PUT', `/productivity/activities/${ids.activity}`, up)).status, 200);
  const acts = (await alice.get('/productivity/activities')).data;
  const list = acts.activities || acts;
  assert.strictEqual(list.find((x) => x._id === ids.activity).status, 'ongoing');
});

test('isolation: another user cannot see, edit or delete Alice’s data', async () => {
  const subj = (await bob.get('/productivity/subjects')).data.subjects;
  assert.ok(!subj.some((x) => x._id === ids.subject), 'subjects are private');
  assert.ok(!(await bob.get('/productivity/blocks')).data.blocks.some((x) => x._id === ids.block), 'calendar is private');
  assert.ok(!(await bob.get('/finance/transactions')).data.transactions.some((x) => x._id === ids.tx), 'transactions are private');
  const acts = (await bob.get('/productivity/activities')).data; const al = acts.activities || acts;
  assert.ok(!al.some((x) => x._id === ids.activity), 'activities are private');
  const fs = (await bob.get('/productivity/focus-sessions')).data; const fl = fs.sessions || fs.focusSessions || fs;
  assert.ok(Array.isArray(fl) && fl.length === 0, 'focus history is private');
  // write attempts on Alice's ids
  for (const [m, u, b] of [
    ['put', `/productivity/subjects/${ids.subject}`, { name: 'Hacked' }], ['del', `/productivity/subjects/${ids.subject}`],
    ['put', `/productivity/blocks/${ids.block}`, { title: 'Hacked' }], ['del', `/productivity/blocks/${ids.block}`],
    ['put', `/finance/transactions/${ids.tx}`, { title: 'Hacked', amount: 1, type: 'expense', category: 'Food', date: '2026-12-01' }], ['del', `/finance/transactions/${ids.tx}`],
    ['del', `/productivity/activities/${ids.activity}`],
  ]) {
    const r = await bob[m](u, b);
    assert.ok([403, 404].includes(r.status), `${m.toUpperCase()} ${u} must be refused, got ${r.status}`);
  }
  // a session tagged with Alice's subject is refused
  const end = new Date();
  const r = await bob.post('/productivity/focus-sessions', { subject: ids.subject, duration: 10, sessionType: 'focus', completed: true, manual: true,
    startTime: new Date(end - 600000).toISOString(), endTime: end.toISOString(), clientId: `bob-${stamp}` });
  assert.ok(r.status >= 400, 'cannot log time against another user’s subject');
  // Alice's data is untouched
  const s = (await alice.get('/productivity/subjects')).data.subjects.find((x) => x._id === ids.subject);
  assert.strictEqual(s.name, 'Data structures & algorithms'); assert.strictEqual(s.minutes, 45);
  assert.ok((await alice.get('/finance/transactions')).data.transactions.some((x) => x._id === ids.tx && x.title === 'Textbook'));
  assert.ok((await alice.get('/productivity/blocks')).data.blocks.some((x) => x._id === ids.block && x.title === 'Revise trees'));
  // growth state is per user
  await alice.put('/productivity/growth', { character: 'aiko', world: 'mountain' });
  const gb = (await bob.get('/productivity/growth?tz=Asia/Kolkata')).data;
  assert.notStrictEqual(gb.character, 'aiko');
});

test('password change: wrong current password refused, new password works', async () => {
  const wrong = await alice.put('/auth/me/password', { currentPassword: 'nope-nope', newPassword: 'better-secret-1' });
  assert.ok(wrong.status >= 400 && wrong.status < 500);
  const ok = await alice.put('/auth/me/password', { currentPassword: 'secret123', newPassword: 'better-secret-1' });
  assert.strictEqual(ok.status, 200, JSON.stringify(ok.data));
  const fresh = client();
  assert.strictEqual((await fresh.post('/auth/login', { email: `alice-${stamp}@test.local`, password: 'secret123' })).status, 401, 'old password no longer works');
  assert.strictEqual((await fresh.post('/auth/login', { email: `alice-${stamp}@test.local`, password: 'better-secret-1' })).status, 200);
});

test('preferences: a partial update only changes the fields it names', async () => {
  await bob.put('/productivity/preferences', { theme: 'dark', scene: 'ocean', ambienceVolume: 40, soundOn: true });
  await bob.put('/productivity/preferences', { theme: 'light' });
  const p = (await bob.get('/productivity/preferences')).data.preferences;
  assert.strictEqual(p.theme, 'light'); assert.strictEqual(p.scene, 'ocean'); assert.strictEqual(p.ambienceVolume, 40); assert.strictEqual(p.soundOn, true);
});

test('cleanup: Alice deletes her activity and transaction', async () => {
  assert.strictEqual((await alice.del(`/productivity/activities/${ids.activity}`)).status, 200);
  assert.strictEqual((await alice.del(`/finance/transactions/${ids.tx}`)).status, 200);
});
