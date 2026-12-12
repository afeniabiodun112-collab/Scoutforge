const router = require('express').Router();
const { Campaign, UploadHistory, User, SentEmail } = require('../models');
const { wrap, requireAuth, requireElite } = require('../middleware/auth');
const { publicUser, rollover, dailyLimit } = require('../lib/plan');
const { cleanEmails, nameFromEmail, personalize } = require('../lib/text');

router.use(requireAuth);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

router.get('/active', wrap(async (req, res) => {
  const c = await Campaign.findOne({ user: req.user._id, kind: 'active' }).lean();
  res.json({ items: c ? c.items : [] });
}));

router.post('/generate', wrap(async (req, res) => {
  const u = req.user;
  rollover(u);
  const { subject = '', body = '', websites = {}, names = {}, variants, source = 'paste', filename } = req.body;
  // Capped well under Mongo's 16MB document limit: each item carries its own full
  // subject/body (up to 200 + 2000 chars), so 5000 items could approach ~10MB and risk
  // tipping over with larger names/websites or multi-byte characters.
  const cleaned = cleanEmails(Array.isArray(req.body.emails) ? req.body.emails.slice(0, 2000) : []);
  if (!cleaned.length) return res.status(400).json({ error: 'Add at least one valid email address' });

  // Hard guard: never generate for an address this user has already emailed,
  // regardless of what the client sends.
  const sentDocs = await SentEmail.find({ user: u._id, email: { $in: cleaned } }, 'email').lean();
  const sentSet = new Set(sentDocs.map((d) => d.email));
  const emails = cleaned.filter((e) => !sentSet.has(e));
  const skipped = cleaned.filter((e) => sentSet.has(e));
  if (!emails.length) {
    return res.status(400).json({
      code: 'ALL_ALREADY_SENT',
      error: `All ${cleaned.length} address${cleaned.length === 1 ? '' : 'es'} in this list ${cleaned.length === 1 ? 'has' : 'have'} already been emailed`,
      skipped,
    });
  }
  if (!String(body).trim()) return res.status(400).json({ error: 'Write a message first' });
  if (String(subject).length > 200 || String(body).length > 2000) return res.status(400).json({ error: 'Subject max 200 and message max 2000 characters' });

  const limit = dailyLimit(u);
  const available = limit - u.emailsToday;
  if (available <= 0) return res.status(429).json({ code: 'DAILY_LIMIT', error: `You have reached today's limit of ${limit} emails` });

  let tpls = [{ subject, body }];
  if (Array.isArray(variants) && variants.length > 1) {
    tpls = variants.slice(0, 5).map((v) => ({ subject: String(v.subject || '').slice(0, 200), body: String(v.body || '').slice(0, 2000) })).filter((v) => v.body.trim());
    if (!tpls.length) tpls = [{ subject, body }];
  }
  const list = emails.slice(0, available);
  const items = list.map((email, i) => {
    const v = tpls[i % tpls.length];
    const w = websites && typeof websites === 'object' && has(websites, email) ? String(websites[email]).slice(0, 120) : email.split('@')[1];
    // Prefer name provided from spreadsheet column over guessing from the email address
    const providedName = names && typeof names === 'object' && has(names, email) ? String(names[email] || '').trim().slice(0, 80) : '';
    const d = { name: providedName || nameFromEmail(email), website: w, email };
    return { email, name: d.name, website: w, subject: personalize(v.subject, d), body: personalize(v.body, d), status: 'pending' };
  });

  // Save the campaign before charging the daily quota. If the process restarts in
  // between, the person loses nothing (worst case: a free regenerate); the old order
  // could burn the quota for a campaign that never actually got saved, doubling the
  // charge on the inevitable retry.
  await Campaign.findOneAndUpdate({ user: u._id, kind: 'active' }, { $set: { items } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  u.emailsToday += items.length;
  await u.save();
  await UploadHistory.create({ user: u._id, source: ['paste', 'file', 'urls'].includes(source) ? source : 'paste', filename: filename ? String(filename).slice(0, 120) : undefined, count: emails.length, emails: emails.slice(0, 2000) });
  res.json({ items, user: publicUser(u), truncated: emails.length > list.length, limit, skipped });
}));

// Mark one row sent (opened) or back to pending (undo).
// Matched by email, not list position: once a list is regenerated or reordered, an
// index from a late/retried request would otherwise land on whichever contact now
// happens to sit at that position.
router.post('/mark', wrap(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const status = req.body.status === 'pending' ? 'pending' : 'sent';
  if (!email) return res.status(400).json({ error: 'Missing email' });
  const from = status === 'sent' ? 'pending' : 'sent';
  const r = await Campaign.updateOne(
    { user: req.user._id, kind: 'active' },
    { $set: { 'items.$[it].status': status } },
    { arrayFilters: [{ 'it.email': email, 'it.status': from }] },
  );
  if (r.modifiedCount) {
    if (status === 'sent') {
      await Promise.all([
        User.updateOne({ _id: req.user._id }, { $inc: { totalSent: 1 } }),
        SentEmail.updateOne({ user: req.user._id, email }, { $set: { sentAt: new Date() } }, { upsert: true }),
      ]);
    } else {
      // Undo must actually free the address again: decrement the counter and drop
      // the permanent SentEmail record, otherwise this contact stays blocked from
      // every future list forever even though nothing was ever sent to them.
      await Promise.all([
        User.updateOne({ _id: req.user._id, totalSent: { $gt: 0 } }, { $inc: { totalSent: -1 } }),
        SentEmail.deleteOne({ user: req.user._id, email }),
      ]);
    }
  }
  const fresh = await User.findById(req.user._id);
  res.json({ user: publicUser(fresh) });
}));

router.post('/bulk', wrap(async (req, res) => {
  const { action } = req.body;
  const filter = { user: req.user._id, kind: 'active' };
  if (action === 'clear') await Campaign.deleteOne(filter);
  else if (action === 'reset') await Campaign.updateOne(filter, { $set: { 'items.$[].status': 'pending' } });
  else if (action === 'mark_all_sent') {
    const c = await Campaign.findOne(filter);
    const pendingItems = c ? c.items.filter((i) => i.status === 'pending') : [];
    if (pendingItems.length) {
      await Campaign.updateOne(filter, { $set: { 'items.$[].status': 'sent' } });
      await User.updateOne({ _id: req.user._id }, { $inc: { totalSent: pendingItems.length } });
      await SentEmail.bulkWrite(pendingItems.map((i) => ({
        updateOne: { filter: { user: req.user._id, email: i.email }, update: { $set: { sentAt: new Date() } }, upsert: true },
      })));
    }
  } else return res.status(400).json({ error: 'Unknown action' });
  const c = await Campaign.findOne(filter).lean();
  res.json({ items: c ? c.items : [], user: publicUser(await User.findById(req.user._id)) });
}));

// ---- Saved campaigns (Elite) ----
router.get('/saved', requireElite, wrap(async (req, res) => {
  const list = await Campaign.find({ user: req.user._id, kind: 'saved' }).sort('-createdAt').limit(50).lean();
  res.json({ campaigns: list.map((c) => ({ id: c._id, name: c.name, count: c.items.length, sent: c.items.filter((i) => i.status === 'sent').length, createdAt: c.createdAt })) });
}));
router.post('/saved', requireElite, wrap(async (req, res) => {
  const active = await Campaign.findOne({ user: req.user._id, kind: 'active' }).lean();
  if (!active || !active.items.length) return res.status(400).json({ error: 'Generate a campaign first' });
  if (await Campaign.countDocuments({ user: req.user._id, kind: 'saved' }) >= 50) return res.status(400).json({ error: 'Saved campaign limit reached (50)' });
  const c = await Campaign.create({ user: req.user._id, kind: 'saved', name: String(req.body.name || '').trim().slice(0, 80) || `Campaign ${new Date().toLocaleDateString('en-GB')}`, items: active.items });
  res.status(201).json({ id: c._id });
}));
router.post('/saved/:id/load', requireElite, wrap(async (req, res) => {
  const c = await Campaign.findOne({ _id: req.params.id, user: req.user._id, kind: 'saved' }).lean();
  if (!c) return res.status(404).json({ error: 'Not found' });
  await Campaign.findOneAndUpdate({ user: req.user._id, kind: 'active' }, { $set: { items: c.items } }, { upsert: true, setDefaultsOnInsert: true });
  res.json({ items: c.items });
}));
router.delete('/saved/:id', requireElite, wrap(async (req, res) => {
  await Campaign.deleteOne({ _id: req.params.id, user: req.user._id, kind: 'saved' });
  res.json({ ok: true });
}));

module.exports = router;
