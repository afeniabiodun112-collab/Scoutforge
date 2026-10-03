const router = require('express').Router();
const { ShareList, User, Notification } = require('../models');
const { wrap, requireAuth, requireElite } = require('../middleware/auth');
const { tierOf } = require('../lib/plan');
const { cleanEmails, isEmail } = require('../lib/text');

router.use(requireAuth, requireElite);
const EXPIRES_DAYS = 5;

router.post('/', wrap(async (req, res) => {
  const toEmail = String(req.body.toEmail || '').trim().toLowerCase();
  const emails = cleanEmails(Array.isArray(req.body.emails) ? req.body.emails.slice(0, 2000) : []);
  if (!isEmail(toEmail)) return res.status(400).json({ error: 'Enter the recipient\'s email' });
  if (toEmail === req.user.email) return res.status(400).json({ error: 'You cannot share a list with yourself' });
  if (!emails.length) return res.status(400).json({ error: 'The list is empty' });
  const to = await User.findOne({ email: toEmail });
  if (!to || tierOf(to) !== 'elite') return res.status(404).json({ error: 'No Elite member found with that email' });
  const s = await ShareList.create({
    from: req.user._id, fromName: req.user.name, to: to._id,
    title: String(req.body.title || '').trim().slice(0, 80) || `${emails.length} emails`,
    emails, subject: String(req.body.subject || '').slice(0, 200), body: String(req.body.body || '').slice(0, 2000),
    expiresAt: new Date(Date.now() + EXPIRES_DAYS * 86400000),
  });
  await Notification.create({ user: to._id, title: 'List shared with you', body: `${req.user.name} sent you ${emails.length} emails.` });
  res.status(201).json({ id: s._id });
}));

const shape = (s) => ({ id: s._id, fromName: s.fromName, title: s.title, count: s.emails.length, hasMessage: !!(s.subject || s.body), imported: s.imported, createdAt: s.createdAt, expiresAt: s.expiresAt });
router.get('/inbox', wrap(async (req, res) => res.json({ lists: (await ShareList.find({ to: req.user._id }).sort('-createdAt').limit(50).lean()).map(shape) })));
router.get('/sent', wrap(async (req, res) => res.json({ lists: (await ShareList.find({ from: req.user._id }).sort('-createdAt').limit(50).lean()).map(shape) })));
router.post('/:id/import', wrap(async (req, res) => {
  const s = await ShareList.findOneAndUpdate({ _id: req.params.id, to: req.user._id }, { $set: { imported: true } }, { new: true }).lean();
  if (!s) return res.status(404).json({ error: 'List not found or expired' });
  res.json({ emails: s.emails, subject: s.subject, body: s.body });
}));
router.delete('/:id', wrap(async (req, res) => { await ShareList.deleteOne({ _id: req.params.id, $or: [{ from: req.user._id }, { to: req.user._id }] }); res.json({ ok: true }); }));

module.exports = router;
