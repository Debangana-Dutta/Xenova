const Subject = require('../models/Subject');
const FocusSession = require('../models/FocusSession');

const pick = (b) => Object.fromEntries(
  ['name', 'priority', 'targetHours', 'examDate', 'topics'].filter((k) => b[k] !== undefined).map((k) => [k, b[k]])
);
const wrap = (fn) => async (req, res, next) => {
  try { await fn(req, res); } catch (e) {
    if (e.name === 'ValidationError' || e.name === 'CastError') res.status(400);
    next(e);
  }
};
const missing = (res) => res.status(404).json({ message: 'Subject not found' });

exports.list = wrap(async (req, res) => {
  const [subjects, totals] = await Promise.all([
    Subject.find({ user: req.user._id }).sort({ createdAt: 1 }).lean(),
    FocusSession.aggregate([
      { $match: { user: req.user._id, sessionType: 'focus', completed: true, subject: { $ne: null } } },
      { $group: { _id: '$subject', minutes: { $sum: '$duration' } } },
    ]),
  ]);
  const by = Object.fromEntries(totals.map((t) => [String(t._id), t.minutes]));
  res.json({ subjects: subjects.map((s) => ({ ...s, minutes: by[s._id] || 0 })) });
});
exports.create = wrap(async (req, res) => {
  res.status(201).json({ subject: await Subject.create({ ...pick(req.body), user: req.user._id }) });
});
exports.update = wrap(async (req, res) => {
  const subject = await Subject.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id }, pick(req.body), { new: true, runValidators: true });
  return subject ? res.json({ subject }) : missing(res);
});
exports.remove = wrap(async (req, res) => {
  const subject = await Subject.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!subject) return missing(res);
  await FocusSession.updateMany({ user: req.user._id, subject: subject._id }, { $set: { subject: null } });
  await require('../models/StudyBlock').updateMany({ user: req.user._id, subject: subject._id }, { $set: { subject: null } });
  return res.json({ message: 'Deleted' });
});
