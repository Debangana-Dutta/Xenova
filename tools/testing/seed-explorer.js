// TEST FIXTURE ONLY. Creates (or resets) a test account with verified focus sessions
// spread over past days, in the database named by MONGO_URI. Never point this at a real database.
// Usage: MONGO_URI=mongodb://127.0.0.1:27017/xenova_test_isolated node tools/testing/seed-explorer.js email days
const path = require('path');
const mongoose = require(path.join(__dirname, '../../node_modules/mongoose'));
const User = require('../../server/models/User');
const FocusSession = require('../../server/models/FocusSession');

(async () => {
  const uri = process.env.MONGO_URI;
  if (!uri || !/test/i.test(uri)) throw new Error('Refusing to seed: MONGO_URI must name a test database');
  const email = process.argv[2] || 'explorer@test.local';
  const days = Number(process.argv[3] || 15);
  await mongoose.connect(uri);
  let user = await User.findOne({ email });
  if (!user) user = await User.create({ name: 'Test Explorer', email, password: 'secret123' });
  await FocusSession.deleteMany({ user: user._id });
  await User.updateOne({ _id: user._id }, { $set: { growth: {} } });
  const docs = [];
  for (let d = days; d >= 1; d--) {
    for (let k = 0; k < 2; k++) {
      const end = new Date(Date.now() - d * 86400000 + (k + 1) * 3600000);
      docs.push({ user: user._id, duration: 25, sessionType: 'focus', completed: true, manual: false, startTime: new Date(end - 25 * 60000), endTime: end, clientId: `fixture-${d}-${k}` });
    }
  }
  await FocusSession.insertMany(docs);
  console.log(`seeded ${docs.length} verified test sessions over ${days} days for ${email}`);
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
