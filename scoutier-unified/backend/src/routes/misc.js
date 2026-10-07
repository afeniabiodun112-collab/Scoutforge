const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const cfg = require('../config');
const { Notification, Feedback, User } = require('../models');
const { wrap, requireAuth } = require('../middleware/auth');
const { isEmail } = require('../lib/text');
const mailer = require('../lib/mailer');

const limiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many messages. Try again later.' } });

// ---- Notifications (bell) ----
router.get('/notifications', requireAuth, wrap(async (req, res) => {
  const list = await Notification.find({ user: req.user._id }).sort('-createdAt').limit(30).lean();
  res.json({ notifications: list, unread: list.filter((n) => !n.read).length });
}));
router.post('/notifications/read', requireAuth, wrap(async (req, res) => { await Notification.updateMany({ user: req.user._id, read: false }, { $set: { read: true } }); res.json({ ok: true }); }));

// ---- Feedback (signed in) ----
router.post('/feedback', limiter, requireAuth, wrap(async (req, res) => {
  const message = String(req.body.message || '').trim().slice(0, 4000);
  if (message.length < 5) return res.status(400).json({ error: 'Please write a little more' });
  const type = ['bug', 'idea', 'general'].includes(req.body.type) ? req.body.type : 'general';
  await Feedback.create({ user: req.user._id, email: req.user.email, type, message });
  if (cfg.adminEmail) mailer.sendPlain(cfg.adminEmail, `[Scoutforge feedback: ${type}] ${req.user.email}`, 'New feedback', `From: ${req.user.name} <${req.user.email}>\n\n${message}`);
  res.json({ ok: true });
}));

// ---- Public contact form ----
router.post('/contact', limiter, wrap(async (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 80);
  const email = String(req.body.email || '').trim().toLowerCase();
  const message = String(req.body.message || '').trim().slice(0, 4000);
  if (!name || !isEmail(email) || message.length < 5) return res.status(400).json({ error: 'Fill in your name, a valid email and a message' });
  await Feedback.create({ email, type: 'contact', message: `${name}: ${message}` });
  if (cfg.adminEmail) mailer.sendPlain(cfg.adminEmail, `[Scoutforge contact] ${name}`, 'New contact message', `From: ${name} <${email}>\n\n${message}`);
  res.json({ ok: true });
}));

module.exports = router;
