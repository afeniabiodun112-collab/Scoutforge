const router = require('express').Router();
const cfg = require('../config');
const { User } = require('../models');
const { wrap, requireAuth } = require('../middleware/auth');
const { monthsEarned } = require('../lib/referral');

router.use(requireAuth);
router.get('/', wrap(async (req, res) => {
  const refs = await User.find({ referredBy: req.user._id }).sort('-createdAt').limit(200).select('name createdAt hasPaidElite').lean();
  const paid = refs.filter((r) => r.hasPaidElite).length;
  const mask = (n) => { const f = n.split(' ')[0]; return f.charAt(0).toUpperCase() + f.slice(1, 12).toLowerCase(); };
  const nextTier = [3, 7, 12].find((t) => paid % 12 < t);
  res.json({
    code: req.user.referralCode,
    link: `${cfg.frontendUrl}/signup/?ref=${req.user.referralCode}`,
    total: refs.length, paid,
    monthsEarned: monthsEarned(paid),
    toNext: nextTier ? nextTier - (paid % 12) : 0,
    referrals: refs.map((r) => ({ name: mask(r.name), joinedAt: r.createdAt, subscribed: !!r.hasPaidElite })),
  });
}));
module.exports = router;
