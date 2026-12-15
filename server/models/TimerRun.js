const mongoose = require('mongoose');

// The server's own record of a running timer. Client clocks are not trusted.
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  clientId: { type: String, required: true, maxlength: 60 },
  minutes: { type: Number, required: true, min: 1, max: 240 },
  activeMs: { type: Number, default: 0 },
  runningSince: { type: Date, default: null },
}, { timestamps: true });
schema.index({ user: 1, clientId: 1 }, { unique: true });
schema.index({ updatedAt: 1 }, { expireAfterSeconds: 90 * 86400 });
module.exports = mongoose.model('TimerRun', schema);
