const mongoose = require('mongoose');

const boardSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  clientId: { type: String, required: true, unique: true, trim: true },
  description: { type: String, trim: true },
  location: { type: String, trim: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  online: { type: Boolean, default: false },
  lastSeen: { type: Date },
  firmware: { type: String, default: '1.0.0' },
  inputs: {
    labels: {
      type: [String],
      default: ['IN1', 'IN2', 'IN3', 'IN4', 'IN5', 'IN6', 'IN7', 'IN8']
    }
  },
  outputs: {
    labels: {
      type: [String],
      default: ['OUT1', 'OUT2', 'OUT3', 'OUT4', 'OUT5', 'OUT6']
    }
  },
  analog: {
    labels: {
      type: [String],
      default: ['AN1', 'AN2']
    }
  },
  active: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('Board', boardSchema);
