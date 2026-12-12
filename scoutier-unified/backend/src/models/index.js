const mongoose = require('mongoose');
const { Schema } = mongoose;
const model = (name, schema) => mongoose.models[name] || mongoose.model(name, schema);

const User = model('User', new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  emailVerified: { type: Boolean, default: false },
  verifyTokenHash: String,
  verifyExpires: Date,
  resetTokenHash: String,
  resetExpires: Date,
  trialEndsAt: Date,
  eliteEndsAt: Date,
  emailsToday: { type: Number, default: 0 },
  usageDate: String,
  totalSent: { type: Number, default: 0 },
  daysActive: { type: Number, default: 0 },
  lastActiveDate: String,
  referralCode: { type: String, unique: true, sparse: true },
  referredBy: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  hasPaidElite: { type: Boolean, default: false },
  referralMonthsAwarded: { type: Number, default: 0 },
}, { timestamps: true }));

const itemSchema = new Schema({
  email: String, name: String, website: String, subject: String, body: String,
  status: { type: String, enum: ['pending', 'sent'], default: 'pending' },
}, { _id: false });

const Campaign = model('Campaign', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', index: true, required: true },
  kind: { type: String, enum: ['active', 'saved'], default: 'active' },
  name: String,
  items: [itemSchema],
}, { timestamps: true }));

const Template = model('Template', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', index: true, required: true },
  name: { type: String, maxlength: 80 },
  subject: { type: String, maxlength: 200, default: '' },
  body: { type: String, maxlength: 2000, default: '' },
}, { timestamps: true }));

const uploadHistorySchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', index: true, required: true },
  source: { type: String, enum: ['paste', 'file', 'urls'], default: 'paste' },
  filename: String,
  count: Number,
  emails: [String],
}, { timestamps: true });
// Each run stores up to 2000 emails with no cap on runs — on a shared free (M0) Atlas
// tier that grows without bound. This is a history/undo convenience, not a permanent
// record (SentEmail is), so let old runs expire automatically.
uploadHistorySchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 });
const UploadHistory = model('UploadHistory', uploadHistorySchema);

// One row per (user, email) ever marked 'sent' — survives clearing/deleting campaigns,
// so Verify can permanently exclude authors already emailed, even long after the
// campaign that sent to them is gone.
const sentEmailSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', index: true, required: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  sentAt: { type: Date, default: Date.now },
}, { timestamps: true });
sentEmailSchema.index({ user: 1, email: 1 }, { unique: true });
const SentEmail = model('SentEmail', sentEmailSchema);

const Payment = model('Payment', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', index: true, required: true },
  reference: { type: String, unique: true },
  interval: { type: String, enum: ['monthly', 'yearly'] },
  amount: Number, // NGN
  // 'processing': Elite grant is underway (payment claimed, not yet confirmed saved) —
  // distinct from 'success' so a crash between claiming the payment and actually
  // granting Elite can still be retried instead of looking "already applied" forever.
  status: { type: String, enum: ['pending', 'processing', 'success', 'failed'], default: 'pending' },
  paidAt: Date,
}, { timestamps: true }));

const ShareList = model('ShareList', new Schema({
  from: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  fromName: String,
  to: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  title: String,
  emails: [String],
  subject: String,
  body: String,
  imported: { type: Boolean, default: false },
  expiresAt: { type: Date, index: { expires: 0 } }, // TTL: Mongo deletes the doc at expiresAt
}, { timestamps: true }));

const Notification = model('Notification', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', index: true, required: true },
  title: String, body: String,
  read: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now, index: { expires: 60 * 60 * 24 * 60 } },
}));

const Feedback = model('Feedback', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User' },
  email: String,
  type: { type: String, default: 'general' },
  message: { type: String, maxlength: 4000 },
}, { timestamps: true }));

module.exports = { User, Campaign, Template, UploadHistory, SentEmail, Payment, ShareList, Notification, Feedback };
