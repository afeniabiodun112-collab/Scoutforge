const router = require('express').Router();
const { UploadHistory } = require('../models');
const { wrap, requireAuth } = require('../middleware/auth');

router.use(requireAuth);
router.get('/', wrap(async (req, res) => {
  const list = await UploadHistory.find({ user: req.user._id }).sort('-createdAt').limit(50).select('-emails').lean();
  res.json({ uploads: list });
}));
router.get('/:id', wrap(async (req, res) => {
  const u = await UploadHistory.findOne({ _id: req.params.id, user: req.user._id }).lean();
  if (!u) return res.status(404).json({ error: 'Not found' });
  res.json({ upload: u });
}));
router.delete('/:id', wrap(async (req, res) => { await UploadHistory.deleteOne({ _id: req.params.id, user: req.user._id }); res.json({ ok: true }); }));
module.exports = router;
