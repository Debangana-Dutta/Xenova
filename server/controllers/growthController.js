const User = require('../models/User');
const FocusSession = require('../models/FocusSession');
const { ACHIEVEMENTS, REWARDS, evaluate } = require('../utils/growth');

// Rosa, Ash and Celeste were retired; anyone who had picked one is shown Haru.
// Their saved value is left untouched in the database.
const CHARACTERS = ['haru', 'ren', 'yuki', 'aiko'];
exports.CHARACTERS = CHARACTERS;
const load = async (id) => (await User.findById(id).select('growth').lean())?.growth || {};
// Writes a date only if the key is absent, so repeats can't award twice.
const once = (id, path, date) => User.updateOne({ _id: id, [path]: { $exists: false } }, { $set: { [path]: date } });

exports.get = async (req, res, next) => {
  try {
    let timeZone = String(req.query.tz || 'UTC');
    try { new Intl.DateTimeFormat('en', { timeZone }); } catch { timeZone = 'UTC'; }
    const sessions = await FocusSession.find({ user: req.user._id, sessionType: 'focus', completed: true, manual: { $ne: true } }).select('duration endTime').lean();
    const { stats, earned } = evaluate(sessions, timeZone);
    const saved = await load(req.user._id);
    for (const [key, date] of Object.entries(earned)) {
      if (!saved.earned?.[key]) await once(req.user._id, `growth.earned.${key}`, date);
    }
    res.json({ stats, achievements: ACHIEVEMENTS, rewards: REWARDS, character: CHARACTERS.includes(saved.character) ? saved.character : 'haru', world: saved.world || 'garden', position: saved.position || 0, garden: saved.garden || null, earned: { ...earned, ...saved.earned }, discovered: saved.discovered || {} });
  } catch (e) { next(e); }
};
exports.character = async (req, res, next) => {
  try {
    const { character, world, position, garden } = req.body;
    const change = {};
    if (CHARACTERS.includes(character)) change['growth.character'] = character;
    if (['garden', 'mountain'].includes(world)) change['growth.world'] = world;
    if (Number.isFinite(position) && position >= 0 && position <= 1000) change['growth.position'] = position;
    if (Number.isFinite(garden?.x) && Number.isFinite(garden?.y) && garden.x >= 2 && garden.x <= 98 && garden.y >= 55 && garden.y <= 99) {
      change['growth.garden'] = { x: garden.x, y: garden.y };
    }
    if (!Object.keys(change).length) return res.status(400).json({ message: 'Nothing valid to save' });
    await User.updateOne({ _id: req.user._id }, { $set: change });
    return res.json({ saved: true });
  } catch (e) { return next(e); }
};
exports.discover = async (req, res, next) => {
  try {
    const { item } = req.body;
    if (!Object.hasOwn(REWARDS, item)) return res.status(400).json({ message: 'Unknown object' });
    const saved = await load(req.user._id);
    const locked = REWARDS[item] && !saved.earned?.[REWARDS[item]];
    if (locked || (item.endsWith('-done') && !saved.discovered?.[item.slice(0, -5)])) return res.status(403).json({ message: 'Still locked' });
    await once(req.user._id, `growth.discovered.${item}`, new Date());
    return res.json({ item });
  } catch (e) { return next(e); }
};
