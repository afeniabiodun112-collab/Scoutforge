const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const cfg = require('../config');
const { User, Notification } = require('../models');
const { wrap, signToken, requireAuth } = require('../middleware/auth');
const { publicUser, rollover } = require('../lib/plan');
const { isEmail } = require('../lib/text');
const mailer = require('../lib/mailer');

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Try again later.' } });
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const rand = () => crypto.randomBytes(32).toString('hex');
const newCode = () => 'SC' + crypto.randomBytes(4).toString('hex').toUpperCase();

router.post('/signup', limiter, wrap(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const ref = String(req.body.ref || '').trim().toUpperCase();
  if (name.length < 2) return res.status(400).json({ error: 'Enter your name' });
  if (!isEmail(email)) return res.status(400).json({ error: 'Enter a valid email address' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  if (await User.findOne({ email })) return res.status(409).json({ error: 'An account with this email already exists' });

  const referrer = ref ? await User.findOne({ referralCode: ref }) : null;
  const token = rand();
  const trialEndsAt = new Date(Date.now() + cfg.trialDays * 86400000);
  const user = await User.create({
    name, email, passwordHash: await bcrypt.hash(password, 12), trialEndsAt,
    referralCode: newCode(), referredBy: referrer ? referrer._id : undefined,
    verifyTokenHash: sha(token), verifyExpires: new Date(Date.now() + 24 * 3600000),
  });
  rollover(user); await user.save();
  mailer.sendVerification(user, token); // don't block signup on email delivery
  await Notification.create({ user: user._id, title: 'Welcome to Scoutforge', body: `Your ${cfg.trialDays}-day free trial has started.` });
  if (referrer) await Notification.create({ user: referrer._id, title: 'New referral', body: `${name.split(' ')[0]} joined with your link.` });
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}));

router.post('/login', limiter, wrap(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const user = await User.findOne({ email });
  const ok = user && (await bcrypt.compare(String(req.body.password || ''), user.passwordHash));
  if (!ok) return res.status(401).json({ error: 'Incorrect email or password' });
  if (cfg.requireVerified && !user.emailVerified) return res.status(403).json({ code: 'EMAIL_NOT_VERIFIED', error: 'Please confirm your email first. Check your inbox.' });
  rollover(user); await user.save();
  res.json({ token: signToken(user), user: publicUser(user) });
}));

router.post('/verify-email', limiter, wrap(async (req, res) => {
  const token = String(req.body.token || '');
  const user = token && await User.findOne({ verifyTokenHash: sha(token), verifyExpires: { $gt: new Date() } });
  if (!user) return res.status(400).json({ error: 'This link is invalid or has expired' });
  user.emailVerified = true; user.verifyTokenHash = undefined; user.verifyExpires = undefined;
  await user.save();
  res.json({ ok: true });
}));

router.post('/resend-verification', limiter, requireAuth, wrap(async (req, res) => {
  const user = req.user;
  if (user.emailVerified) return res.json({ ok: true });
  const token = rand();
  user.verifyTokenHash = sha(token); user.verifyExpires = new Date(Date.now() + 24 * 3600000);
  await user.save();
  await mailer.sendVerification(user, token);
  res.json({ ok: true });
}));

router.post('/forgot-password', limiter, wrap(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const user = isEmail(email) && await User.findOne({ email });
  if (user) {
    const token = rand();
    user.resetTokenHash = sha(token); user.resetExpires = new Date(Date.now() + 3600000);
    await user.save();
    await mailer.sendReset(user, token);
  }
  res.json({ ok: true }); // same response either way: no account enumeration
}));

router.post('/reset-password', limiter, wrap(async (req, res) => {
  const token = String(req.body.token || '');
  const password = String(req.body.password || '');
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  const user = token && await User.findOne({ resetTokenHash: sha(token), resetExpires: { $gt: new Date() } });
  if (!user) return res.status(400).json({ error: 'This reset link is invalid or has expired' });
  user.passwordHash = await bcrypt.hash(password, 12);
  user.resetTokenHash = undefined; user.resetExpires = undefined;
  await user.save();
  res.json({ ok: true });
}));

module.exports = router;
