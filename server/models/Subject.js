const mongoose = require('mongoose');

const Topic = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  status: { type: String, enum: ['not_started', 'in_progress', 'completed'], default: 'not_started' },
});

module.exports = mongoose.model('Subject', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  targetHours: { type: Number, min: 0, max: 10000, default: 0 },
  examDate: { type: String, match: /^(\d{4}-\d{2}-\d{2})?$/, default: '' },
  topics: [Topic],
}, { timestamps: true }));
