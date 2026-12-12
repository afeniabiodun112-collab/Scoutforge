const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { wrap, requireAuth } = require('../middleware/auth');
const { publicUser, rollover } = require('../lib/plan');
const M = require('../models');

router.use(requireAuth);

router.get('/', wrap(async (req, res) => {
  const u = req.user;
  const before = u.lastActiveDate;
  rollover(u);
  if (u.lastActiveDate !== before) await u.save();
  res.json({ user: publicUser(u) });
}));

router.patch('/', wrap(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'Enter a valid name' });
  req.user.name = name; await req.user.save();
  res.json({ user: publicUser(req.user) });
}));

router.post('/password', wrap(async (req, res) => {
  const { current = '', next = '' } = req.body;
  if (!(await bcrypt.compare(String(current), req.user.passwordHash))) return res.status(400).json({ error: 'Current password is incorrect' });
  if (String(next).length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters' });
  req.user.passwordHash = await bcrypt.hash(String(next), 12); await req.user.save();
  res.json({ ok: true });
}));

router.delete('/', wrap(async (req, res) => {
  if (!(await bcrypt.compare(String(req.body.password || ''), req.user.passwordHash))) return res.status(400).json({ error: 'Password is incorrect' });
  const id = req.user._id;
  await Promise.all([
    M.Campaign.deleteMany({ user: id }), M.Template.deleteMany({ user: id }), M.UploadHistory.deleteMany({ user: id }),
    M.Notification.deleteMany({ user: id }), M.ShareList.deleteMany({ $or: [{ from: id }, { to: id }] }),
    // SentEmail rows hold other people's email addresses (the recipients this account
    // emailed); deleting the account must not leave that data behind indefinitely.
    M.SentEmail.deleteMany({ user: id }), M.Payment.deleteMany({ user: id }), M.Feedback.deleteMany({ user: id }),
    M.User.updateMany({ referredBy: id }, { $unset: { referredBy: 1 } }),
  ]);
  await M.User.deleteOne({ _id: id });
  res.json({ ok: true });
}));

module.exports = router;
