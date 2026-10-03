const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/;
const isEmail = (e) => typeof e === 'string' && e.length <= 254 && EMAIL_RE.test(e);

function nameFromEmail(email) {
  const local = String(email).split('@')[0] || '';
  const first = local.split(/[._\-+]/)[0].replace(/[0-9]+/g, '');
  if (first.length < 2) return 'there';
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}
function personalize(tpl, d) {
  return String(tpl || '')
    .replace(/\{name\}/gi, () => d.name)
    .replace(/\{website\}/gi, () => d.website)
    .replace(/\{email\}/gi, () => d.email);
}
function cleanEmails(arr) {
  const seen = new Set();
  const out = [];
  for (const raw of arr || []) {
    const e = String(raw).trim().toLowerCase();
    if (isEmail(e) && !seen.has(e)) { seen.add(e); out.push(e); }
  }
  return out;
}
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
module.exports = { isEmail, nameFromEmail, personalize, cleanEmails, escapeRegex };
