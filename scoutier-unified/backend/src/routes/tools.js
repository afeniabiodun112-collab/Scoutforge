const router = require('express').Router();
const dns = require('dns').promises;
const rateLimit = require('express-rate-limit');
const { UploadHistory, Campaign, SentEmail } = require('../models');
const { wrap, requireAuth, requireElite } = require('../middleware/auth');
const { spamCheck, grammarCheck, rephrase, analyzeSubject, smartFixEmails } = require('../lib/writing');
const { scoutSite } = require('../lib/scout');
const { cleanEmails, nameFromEmail, personalize, escapeRegex } = require('../lib/text');
const mailer = require('../lib/mailer');

router.use(requireAuth);
// Key by the signed-in account, not the IP: many mobile users share a single carrier
// IP (CGNAT), so IP-based limiting could throttle one user for another's usage.
router.use(rateLimit({
  windowMs: 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false, message: { error: 'Slow down a little' },
  keyGenerator: (req) => (req.user ? String(req.user._id) : req.ip),
}));
const txt = (v, max = 5000) => String(v || '').slice(0, max);

// Free for all plans: check which email domains can receive mail
const mxCache = new Map(); // domain -> { ok, expiresAt }
const POSITIVE_TTL = 24 * 3600 * 1000; // a domain confirmed deliverable rarely changes
const NEGATIVE_TTL = 10 * 60 * 1000;   // a "no" might just be a transient DNS hiccup — recheck soon
async function domainOk(d) {
  const hit = mxCache.get(d);
  if (hit && hit.expiresAt > Date.now()) return hit.ok;
  let ok = false;
  try { ok = (await dns.resolveMx(d)).length > 0; } catch {}
  if (!ok) { try { ok = (await dns.resolve4(d)).length > 0; } catch {} }
  if (mxCache.size > 5000) mxCache.clear();
  mxCache.set(d, { ok, expiresAt: Date.now() + (ok ? POSITIVE_TTL : NEGATIVE_TTL) });
  return ok;
}
router.post('/verify', wrap(async (req, res) => {
  const raw = Array.isArray(req.body.emails) ? req.body.emails.slice(0, 1000) : [];
  // Report addresses the client sent more than once, before cleanEmails dedupes them away.
  const duplicates = [];
  {
    const seen = new Set();
    for (const v of raw) {
      const e = String(v).trim().toLowerCase();
      if (!e) continue;
      if (seen.has(e)) duplicates.push(e); else seen.add(e);
    }
  }
  // cleanEmails lowercases, trims and dedupes the pasted/imported list
  const emails = cleanEmails(raw);
  const domains = [...new Set(emails.map((e) => e.split('@')[1]))];
  const ok = new Map();
  for (let i = 0; i < domains.length; i += 15) {
    await Promise.all(domains.slice(i, i + 15).map(async (d) => ok.set(d, await domainOk(d))));
  }
  const deliverable = emails.filter((e) => ok.get(e.split('@')[1]));
  const invalid = emails.filter((e) => !ok.get(e.split('@')[1]));

  // Drop anyone we've already sent to before, across every past campaign —
  // even ones that were later cleared — so Verify never lets the same author
  // get emailed twice.
  const sentDocs = deliverable.length
    ? await SentEmail.find({ user: req.user._id, email: { $in: deliverable } }, 'email sentAt').lean()
    : [];
  const sentSet = new Set(sentDocs.map((d) => d.email));
  const valid = deliverable.filter((e) => !sentSet.has(e));
  const alreadySent = deliverable.filter((e) => sentSet.has(e));
  const sentAt = {};
  sentDocs.forEach((d) => { sentAt[d.email] = d.sentAt; });

  res.json({ valid, invalid, alreadySent, duplicates: [...new Set(duplicates)], sentAt });
}));

// Cheap sent-history lookup (no DNS). The dashboard calls this as soon as emails
// are pasted or imported, so addresses already contacted never enter a new list.
router.post('/sent-check', wrap(async (req, res) => {
  const raw = Array.isArray(req.body.emails) ? req.body.emails.slice(0, 5000) : [];
  const emails = [...new Set(raw.map((e) => String(e).trim().toLowerCase()).filter(Boolean))];
  const docs = emails.length
    ? await SentEmail.find({ user: req.user._id, email: { $in: emails } }, 'email sentAt').lean()
    : [];
  res.json({ sent: docs.map((d) => ({ email: d.email, sentAt: d.sentAt })) });
}));

// Local text cleanup, free for all plans on the Email tools page; "AI Smart Fix" on the dashboard is Elite
router.post('/extract', wrap(async (req, res) => res.json(smartFixEmails(txt(req.body.text, 500000)))));
router.post('/ai-fix', requireElite, wrap(async (req, res) => res.json(smartFixEmails(txt(req.body.text, 500000)))));

// ---- Elite tools ----
router.post('/grammar', requireElite, wrap(async (req, res) => res.json(grammarCheck(txt(req.body.text, 2000)))));
router.post('/spam', requireElite, wrap(async (req, res) => res.json(spamCheck(txt(req.body.subject, 200), txt(req.body.body, 2000)))));
router.post('/rephrase', requireElite, wrap(async (req, res) => res.json({ variants: rephrase(txt(req.body.text, 2000)) })));
router.post('/analyze-subject', requireElite, wrap(async (req, res) => res.json(analyzeSubject(txt(req.body.subject, 200)))));

router.post('/scout', requireElite, wrap(async (req, res) => {
  const urls = (Array.isArray(req.body.urls) ? req.body.urls : []).map((u) => txt(u, 300).trim()).filter(Boolean).slice(0, 10);
  if (!urls.length) return res.status(400).json({ error: 'Add at least one website URL' });
  const results = [];
  for (let i = 0; i < urls.length; i += 3) {
    results.push(...(await Promise.all(urls.slice(i, i + 3).map(async (u) => {
      try { return await scoutSite(u); } catch (e) { return { website: u, emails: [], error: e.message }; }
    }))));
  }
  res.json({ results });
}));

router.post('/test-email', requireElite, wrap(async (req, res) => {
  const d = { name: nameFromEmail(req.user.email), website: 'example.com', email: req.user.email };
  const subject = personalize(txt(req.body.subject, 200), d) || '(no subject)';
  const body = personalize(txt(req.body.body, 2000), d);
  if (!body.trim()) return res.status(400).json({ error: 'Write a message first' });
  const r = await mailer.sendPlain(req.user.email, `[Test] ${subject}`, 'Test email preview', body);
  if (r.error) return res.status(502).json({ error: 'Could not send test email' });
  res.json({ ok: true, skipped: !!r.skipped });
}));

// Search across your own upload history and campaigns
router.get('/search', requireElite, wrap(async (req, res) => {
  const q = txt(req.query.q, 80).trim().toLowerCase();
  if (q.length < 2) return res.json({ results: [] });
  const re = new RegExp(escapeRegex(q), 'i');
  const [ups, camps] = await Promise.all([
    UploadHistory.find({ user: req.user._id, emails: re }).sort('-createdAt').limit(20).lean(),
    Campaign.find({ user: req.user._id, 'items.email': re }).limit(10).lean(),
  ]);
  const map = new Map();
  ups.forEach((u) => u.emails.forEach((e) => { if (re.test(e) && !map.has(e)) map.set(e, `Upload ${new Date(u.createdAt).toLocaleDateString('en-GB')}`); }));
  camps.forEach((c) => c.items.forEach((i) => { if (re.test(i.email)) map.set(i.email, `${c.kind === 'active' ? 'Current' : c.name} (${i.status})`); }));
  res.json({ results: [...map].slice(0, 50).map(([email, where]) => ({ email, where })) });
}));

module.exports = router;
