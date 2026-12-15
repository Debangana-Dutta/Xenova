const mongoose = require('mongoose');

module.exports = mongoose.model('StudyBlock', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  time: { type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/, default: '18:00' },
  minutes: { type: Number, required: true, min: 5, max: 720 },
  done: { type: Boolean, default: false },
}, { timestamps: true }));
