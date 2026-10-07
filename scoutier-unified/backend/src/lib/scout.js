// Fetches public web pages and extracts email addresses, with SSRF protections.
const dns = require('dns').promises;
const net = require('net');

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const l = ip.toLowerCase();
  if (l.startsWith('::ffff:')) return isPrivateIp(l.slice(7));
  return l === '::1' || l === '::' || l.startsWith('fc') || l.startsWith('fd') || l.startsWith('fe8') || l.startsWith('fe9') || l.startsWith('fea') || l.startsWith('feb');
}
async function assertPublic(url) {
  const u = new URL(url);
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Only http/https URLs');
  if (u.port && !['80', '443'].includes(u.port)) throw new Error('Port not allowed');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host)) { if (isPrivateIp(host)) throw new Error('Blocked address'); return u; }
  const addrs = await dns.lookup(host, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new Error('Blocked address');
  return u;
}
async function fetchText(url, hops = 0) {
  const u = await assertPublic(url);
  const res = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(8000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; ScoutforgeBot/1.0)', accept: 'text/html' } });
  if ([301, 302, 303, 307, 308].includes(res.status)) {
    const loc = res.headers.get('location');
    if (!loc || hops >= 3) throw new Error('Too many redirects');
    return fetchText(new URL(loc, u).toString(), hops + 1);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const reader = res.body.getReader();
  const chunks = [];
  let size = 0;
  while (size < 600000) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); size += value.length;
  }
  try { reader.cancel(); } catch {}
  return Buffer.concat(chunks).toString('utf8');
}
const JUNK = /\.(png|jpe?g|gif|svg|webp|css|js)$|^(example|domain|email|name|user|your)@|sentry|wixpress|@2x|noreply@|no-reply@/i;
function extract(html) {
  const text = html.replace(/&#64;|&commat;/gi, '@').replace(/\s*\[at\]\s*/gi, '@');
  const set = new Set();
  for (const m of text.match(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g) || []) {
    const e = m.toLowerCase();
    if (!JUNK.test(e)) set.add(e);
  }
  return [...set];
}
async function scoutSite(input) {
  let url = String(input).trim();
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  const base = await assertPublic(url);
  const website = base.hostname.replace(/^www\./, '');
  const pages = [base.toString()];
  const emails = new Set();
  for (let i = 0; i < pages.length && i < 4; i++) {
    try {
      const html = await fetchText(pages[i]);
      extract(html).forEach((e) => emails.add(e));
      if (i === 0 && emails.size === 0) {
        for (const p of ['/contact', '/contact-us', '/about']) pages.push(new URL(p, base).toString());
      }
    } catch (e) { if (i === 0) return { website, emails: [], error: e.message }; }
  }
  return { website, emails: [...emails].slice(0, 20) };
}
module.exports = { scoutSite };
