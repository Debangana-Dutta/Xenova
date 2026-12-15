const User = require('../models/User');

const RULES = {
  theme: ['light', 'dark', 'system'],
  scene: ['study', 'japanese', 'cabin', 'mountain', 'rain', 'night', 'ocean'],
  atmosphere: ['minimal', 'natural', 'immersive'],
  music: ['piano', 'pad'],
  ambience: ['forest', 'stream', 'fire', 'wind', 'rain', 'night', 'ocean', 'library'],
};
const clean = (body = {}) => {
  const out = {};
  for (const [k, list] of Object.entries(RULES)) if (list.includes(body[k])) out[k] = body[k];
  for (const [k, min, max] of [['brightness', 60, 120], ['musicVolume', 0, 100], ['ambienceVolume', 0, 100]]) {
    if (Number.isFinite(body[k])) out[k] = Math.min(max, Math.max(min, body[k]));
  }
  // Older ids from earlier versions map onto the current ambience set.
  if (!out.ambience && ({ crickets: 'night', cafe: 'library' })[body.ambience]) out.ambience = ({ crickets: 'night', cafe: 'library' })[body.ambience];
  for (const k of ['animate', 'loop', 'soundOn', 'muted', 'effects', 'haptics']) if (typeof body[k] === 'boolean') out[k] = body[k];
  if (Array.isArray(body.favourites)) out.favourites = [...RULES.music, ...RULES.ambience].filter((id) => body.favourites.includes(id));
  return out;
};
exports.clean = clean;
exports.get = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('studyPreferences').lean();
    res.json({ preferences: user?.studyPreferences || {} });
  } catch (e) { next(e); }
};
exports.save = async (req, res, next) => {
  try {
    // Merge: only the valid fields that were sent are changed, so a partial
    // update (e.g. just the theme) never wipes the other settings.
    const changes = clean(req.body);
    const set = Object.fromEntries(Object.entries(changes).map(([k, v]) => [`studyPreferences.${k}`, v]));
    if (Object.keys(set).length) await User.updateOne({ _id: req.user._id }, { $set: set });
    const user = await User.findById(req.user._id).select('studyPreferences').lean();
    res.json({ preferences: user?.studyPreferences || {} });
  } catch (e) { next(e); }
};
