// Fetches public web pages and extracts email addresses, with SSRF protections.
const dns = require('dns').promises;
const net = require('net');
const http = require('http');
const https = require('https');
const zlib = require('zlib');

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const l = ip.toLowerCase();
  if (l.startsWith('::ffff:')) return isPrivateIp(l.slice(7));
  return l === '::1' || l === '::' || l.startsWith('fc') || l.startsWith('fd') || l.startsWith('fe8') || l.startsWith('fe9') || l.startsWith('fea') || l.startsWith('feb');
}

// Resolves and validates a hostname once, returning the concrete addresses that were
// checked. The caller must connect to exactly these addresses (see `lookup` below) —
// never re-resolve the hostname later, or a DNS answer that changes between the check
// and the actual connection (DNS rebinding) could route the request to a private address
// that was never validated.
async function resolveValidated(hostname) {
  if (net.isIP(hostname)) {
    const ip = hostname.replace(/^\[|\]$/g, '');
    if (isPrivateIp(ip)) throw new Error('Blocked address');
    return [{ address: ip, family: net.isIP(ip) === 6 ? 6 : 4 }];
  }
  const addrs = await dns.lookup(hostname, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new Error('Blocked address');
  return addrs;
}

async function assertPublic(url) {
  const u = new URL(url);
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Only http/https URLs');
  if (u.port && !['80', '443'].includes(u.port)) throw new Error('Port not allowed');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  const addrs = await resolveValidated(host);
  return { url: u, addrs };
}

// Issues one request, pinning the TCP connection to the already-validated addresses via
// a custom `lookup`, so Node never performs a second, independent DNS lookup for this
// request (which an attacker controlling the domain's DNS could answer differently).
function requestOnce(u, addrs) {
  return new Promise((resolve, reject) => {
    const mod = u.protocol === 'https:' ? https : http;
    const lookup = (hostname, options, cb) => {
      const family = options.family || 0;
      const list = family ? addrs.filter((a) => a.family === family) : addrs;
      if (!list.length) return cb(new Error('Blocked address'));
      cb(null, list[0].address, list[0].family);
    };
    const req = mod.request(u, {
      method: 'GET',
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; ScoutforgeBot/1.0)', accept: 'text/html', 'accept-encoding': 'gzip, deflate, br' },
      lookup,
      timeout: 8000,
    }, (res) => resolve(res));
    req.on('timeout', () => req.destroy(new Error('Request timed out')));
    req.on('error', reject);
    req.end();
  });
}

async function fetchText(url, hops = 0) {
  const { url: u, addrs } = await assertPublic(url);
  const res = await requestOnce(u, addrs);

  if ([301, 302, 303, 307, 308].includes(res.statusCode)) {
    const loc = res.headers.location;
    res.resume(); // drain and discard — never leave a redirect body open (socket leak)
    if (!loc || hops >= 3) throw new Error('Too many redirects');
    return fetchText(new URL(loc, u).toString(), hops + 1);
  }
  if (res.statusCode < 200 || res.statusCode >= 300) {
    res.resume(); // same here for an error response body
    throw new Error(`HTTP ${res.statusCode}`);
  }

  const chunks = [];
  let size = 0;
  await new Promise((resolve, reject) => {
    res.on('data', (chunk) => {
      size += chunk.length;
      if (size > 600000) { res.destroy(); resolve(); return; }
      chunks.push(chunk);
    });
    res.on('end', resolve);
    res.on('error', reject);
  });

  let buf = Buffer.concat(chunks);
  const enc = (res.headers['content-encoding'] || '').toLowerCase();
  try {
    if (enc === 'gzip') buf = zlib.gunzipSync(buf);
    else if (enc === 'deflate') buf = zlib.inflateSync(buf);
    else if (enc === 'br') buf = zlib.brotliDecompressSync(buf);
  } catch { /* leave the raw bytes if decompression fails */ }
  return buf.toString('utf8');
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
  const { url: base } = await assertPublic(url);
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
