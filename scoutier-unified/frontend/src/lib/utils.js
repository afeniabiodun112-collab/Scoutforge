const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/;
export const isEmail = (e) => EMAIL_RE.test(e);
export const splitTokens = (text) => String(text || '').split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean);
export function parseEmails(text) {
  const seen = new Set(); const out = [];
  for (const t of splitTokens(text)) { const e = t.toLowerCase(); if (isEmail(e) && !seen.has(e)) { seen.add(e); out.push(e); } }
  return out;
}
export const extractEmails = (text) => {
  const m = String(text || '').match(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g) || [];
  return Array.from(new Set(m.map((e) => e.toLowerCase())));
};
export function nameFromEmail(email) {
  const first = String(email).split('@')[0].split(/[._\-+]/)[0].replace(/[0-9]+/g, '');
  return first.length < 2 ? 'there' : first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}
export function personalize(tpl, d) {
  return String(tpl || '').replace(/\{name\}/gi, () => d.name).replace(/\{website\}/gi, () => d.website).replace(/\{email\}/gi, () => d.email);
}
// mailto: must use %20 (not +) for spaces and CRLF newlines
export function buildMailto(to, subject, body) {
  const p = [];
  if (subject) p.push('subject=' + encodeURIComponent(subject));
  if (body) p.push('body=' + encodeURIComponent(body).replace(/%0A/g, '%0D%0A'));
  return 'mailto:' + encodeURIComponent(to).replace(/%40/g, '@') + (p.length ? '?' + p.join('&') : '');
}
export const naira = (n) => '₦' + Number(n).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtDate = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const cx = (...a) => a.filter(Boolean).join(' ');
export function download(filename, text, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
