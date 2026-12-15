const TimerRun = require('../models/TimerRun');
const { apply } = require('../utils/sessionRules');

module.exports = async (req, res, next) => {
  try {
    const { clientId, action, minutes } = req.body;
    if (typeof clientId !== 'string' || !['start', 'pause', 'resume'].includes(action)) return res.status(400).json({ message: 'Invalid timer event' });
    const key = { user: req.user._id, clientId };
    if (action === 'start') {
      if (!(minutes >= 1 && minutes <= 240)) return res.status(400).json({ message: 'Invalid length' });
      // $setOnInsert: repeating "start" can never move the start time.
      await TimerRun.updateOne(key, { $setOnInsert: { minutes, runningSince: new Date() } }, { upsert: true, runValidators: true });
    } else {
      const run = await TimerRun.findOne(key);
      const change = run && apply(run, action);
      if (change) await TimerRun.updateOne(key, change);
    }
    return res.json({ ok: true });
  } catch (e) { return next(e); }
};
