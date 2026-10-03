const router = require('express').Router();
const { Template } = require('../models');
const { wrap, requireAuth } = require('../middleware/auth');
const { publicUser } = require('../lib/plan');

router.use(requireAuth);
router.get('/', wrap(async (req, res) => {
  const list = await Template.find({ user: req.user._id }).sort('createdAt').lean();
  res.json({ templates: list, limit: publicUser(req.user).templateLimit });
}));
router.post('/', wrap(async (req, res) => {
  const limit = publicUser(req.user).templateLimit;
  if (await Template.countDocuments({ user: req.user._id }) >= limit) return res.status(403).json({ code: 'TEMPLATE_LIMIT', error: `Template limit reached (${limit}). Upgrade to Elite for more.` });
  const body = String(req.body.body || '').slice(0, 2000);
  if (!body.trim()) return res.status(400).json({ error: 'Template message is empty' });
  const t = await Template.create({ user: req.user._id, name: String(req.body.name || '').trim().slice(0, 80) || 'Untitled', subject: String(req.body.subject || '').slice(0, 200), body });
  res.status(201).json({ template: t });
}));
router.delete('/', wrap(async (req, res) => { await Template.deleteMany({ user: req.user._id }); res.json({ ok: true }); }));
router.delete('/:id', wrap(async (req, res) => { await Template.deleteOne({ _id: req.params.id, user: req.user._id }); res.json({ ok: true }); }));

module.exports = router;
