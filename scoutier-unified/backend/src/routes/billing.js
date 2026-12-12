const router = require('express').Router();
const crypto = require('crypto');
const cfg = require('../config');
const { Payment, User, Notification } = require('../models');
const { wrap, requireAuth } = require('../middleware/auth');
const { publicUser } = require('../lib/plan');
const { rewardReferrer } = require('../lib/referral');

const PS = 'https://api.paystack.co';
async function paystack(path, opts = {}) {
  const r = await fetch(PS + path, { ...opts, headers: { Authorization: `Bearer ${cfg.paystackSecret}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(15000) });
  return r.json();
}

// Idempotent: safe to call from both /verify and the webhook.
//
// Two-phase on purpose: claim the payment ('pending' -> 'processing') BEFORE granting
// Elite, and only mark it 'success' AFTER the grant is saved. The old version marked
// 'success' first and granted Elite after — a crash in between meant the customer had
// paid, got no Elite, and every retry saw status 'success' and silently did nothing.
// A payment stuck in 'processing' (a genuine mid-flight crash) is still re-claimable
// once it's a couple of minutes stale, so a retry can always finish the job.
async function applySuccess(paymentId) {
  const staleBefore = new Date(Date.now() - 2 * 60 * 1000);
  const p = await Payment.findOneAndUpdate(
    { _id: paymentId, $or: [{ status: 'pending' }, { status: 'processing', updatedAt: { $lt: staleBefore } }] },
    { $set: { status: 'processing' } },
    { new: true },
  );
  if (!p) {
    const existing = await Payment.findById(paymentId).select('status').lean();
    return existing?.status === 'success';
  }
  const user = await User.findById(p.user);
  const days = p.interval === 'yearly' ? 365 : 30;
  const start = user.eliteEndsAt && user.eliteEndsAt > new Date() ? user.eliteEndsAt : new Date();
  user.eliteEndsAt = new Date(start.getTime() + days * 86400000);
  user.hasPaidElite = true;
  await user.save();
  await Payment.updateOne({ _id: paymentId }, { $set: { status: 'success', paidAt: new Date() } });
  await Notification.create({ user: user._id, title: 'Elite activated', body: `Your Elite plan is active until ${user.eliteEndsAt.toLocaleDateString('en-GB')}.` });
  await rewardReferrer(user);
  return true;
}

// Webhook (raw body is mounted in server.js)
const webhook = wrap(async (req, res) => {
  if (!cfg.paystackSecret) return res.sendStatus(404);
  const sig = req.headers['x-paystack-signature'];
  const hash = crypto.createHmac('sha512', cfg.paystackSecret).update(req.body).digest('hex');
  if (!sig || sig.length !== hash.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(hash))) return res.sendStatus(401);
  const evt = JSON.parse(req.body.toString('utf8'));
  if (evt.event === 'charge.success') {
    const p = await Payment.findOne({ reference: evt.data.reference });
    if (p && evt.data.currency === 'NGN' && Number(evt.data.amount) === p.amount * 100) await applySuccess(p._id);
  }
  res.sendStatus(200);
});

router.use(requireAuth);

router.get('/', wrap(async (req, res) => {
  const payments = await Payment.find({ user: req.user._id, status: 'success' }).sort('-paidAt').limit(50).lean();
  res.json({
    user: publicUser(req.user),
    prices: cfg.prices,
    checkoutEnabled: !!cfg.paystackSecret,
    payments: payments.map((p) => ({ id: p._id, reference: p.reference, interval: p.interval, amount: p.amount, paidAt: p.paidAt })),
  });
}));

router.post('/initialize', wrap(async (req, res) => {
  if (!cfg.paystackSecret) return res.status(503).json({ error: 'Online payment is not enabled yet. Contact support.' });
  const interval = req.body.interval === 'monthly' ? 'monthly' : 'yearly';
  const amount = cfg.prices[interval];
  const reference = `SC_${req.user._id}_${Date.now()}`;
  const data = await paystack('/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify({ email: req.user.email, amount: amount * 100, currency: 'NGN', reference, callback_url: `${cfg.frontendUrl}/billing/`, metadata: { userId: String(req.user._id), interval } }),
  });
  if (!data.status) return res.status(502).json({ error: 'Could not start payment' });
  await Payment.create({ user: req.user._id, reference, interval, amount, status: 'pending' });
  res.json({ url: data.data.authorization_url, reference });
}));

router.post('/verify', wrap(async (req, res) => {
  const reference = String(req.body.reference || '');
  const p = await Payment.findOne({ reference, user: req.user._id });
  if (!p) return res.status(404).json({ error: 'Payment not found' });
  if (p.status !== 'success') {
    const data = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`);
    const d = data && data.data;
    if (data.status && d && d.status === 'success' && d.currency === 'NGN' && Number(d.amount) === p.amount * 100) await applySuccess(p._id);
    else return res.json({ status: d && d.status ? d.status : 'pending', user: publicUser(req.user) });
  }
  res.json({ status: 'success', user: publicUser(await User.findById(req.user._id)) });
}));

module.exports = { router, webhook };
