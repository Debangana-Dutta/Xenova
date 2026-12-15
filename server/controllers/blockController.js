const StudyBlock = require('../models/StudyBlock');
const Subject = require('../models/Subject');

const pick = (b) => Object.fromEntries(
  ['subject', 'title', 'date', 'time', 'minutes', 'done'].filter((k) => b[k] !== undefined).map((k) => [k, k === 'subject' ? b[k] || null : b[k]])
);
const wrap = (fn) => async (req, res, next) => {
  try {
    if (req.body?.subject && !(await Subject.exists({ _id: req.body.subject, user: req.user._id }))) {
      return res.status(400).json({ message: 'Unknown subject' });
    }
    await fn(req, res);
  } catch (e) {
    if (e.name === 'ValidationError' || e.name === 'CastError') res.status(400);
    next(e);
  }
};
const send = (res, block) => (block ? res.json({ block }) : res.status(404).json({ message: 'Study block not found' }));

exports.list = wrap(async (req, res) => {
  res.json({ blocks: await StudyBlock.find({ user: req.user._id }).sort({ date: 1, time: 1 }).lean() });
});
exports.create = wrap(async (req, res) => {
  res.status(201).json({ block: await StudyBlock.create({ ...pick(req.body), user: req.user._id }) });
});
exports.update = wrap(async (req, res) => send(res, await StudyBlock.findOneAndUpdate(
  { _id: req.params.id, user: req.user._id }, pick(req.body), { new: true, runValidators: true })));
exports.remove = wrap(async (req, res) => send(res, await StudyBlock.findOneAndDelete({ _id: req.params.id, user: req.user._id })));
