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

/** Simple CSV line parser that respects quoted fields. */
function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQuotes) {
      if (c === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQuotes = false;
      } else cur += c;
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',' || c === '\t' || c === ';') {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += c;
    }
  }
  out.push(cur.trim());
  return out;
}

/**
 * Parse spreadsheet text (CSV) or array-of-arrays (XLSX) into structured contacts.
 * Detects name / email / website columns by header keywords or by content.
 * Returns { emails: string[], nameMap: { [email]: name }, siteMap: { [email]: website } }
 */
export function parseSpreadsheet(rowsOrText) {
  let rows = [];
  if (typeof rowsOrText === 'string') {
    const lines = String(rowsOrText).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    rows = lines.map(parseCsvLine);
  } else if (Array.isArray(rowsOrText)) {
    rows = rowsOrText.map((r) => (Array.isArray(r) ? r.map((c) => (c == null ? '' : String(c).trim())) : [String(r ?? '').trim()]));
  }
  if (!rows.length) return { emails: [], nameMap: {}, siteMap: {}, duplicates: [] };

  const maxCols = Math.max(...rows.map((r) => r.length));
  // Normalize every row to the same width
  rows = rows.map((r) => {
    const copy = r.slice();
    while (copy.length < maxCols) copy.push('');
    return copy;
  });

  const headerish = (s) => {
    const t = String(s || '').toLowerCase().replace(/[\s_\-]+/g, '');
    if (!t) return null;
    if (/^(name|fullname|firstname|first|contactname|recipient|person)$/.test(t)) return 'name';
    if (/^(email|emailaddress|e-mail|mail|emailid)$/.test(t)) return 'email';
    if (/^(website|url|site|web|domain|link|companywebsite|homepage)$/.test(t)) return 'website';
    return null;
  };

  // Try header detection on first row
  let start = 0;
  let colMap = {}; // role -> col index
  const firstRoles = rows[0].map(headerish);
  if (firstRoles.some(Boolean)) {
    firstRoles.forEach((role, i) => { if (role && colMap[role] == null) colMap[role] = i; });
    start = 1;
  }

  // Content-based fallback if we still miss email (or everything)
  if (colMap.email == null) {
    const scores = Array.from({ length: maxCols }, () => ({ email: 0, name: 0, website: 0 }));
    for (let r = start; r < rows.length; r++) {
      for (let c = 0; c < maxCols; c++) {
        const v = rows[r][c];
        if (!v) continue;
        if (isEmail(v.toLowerCase()) || /@/.test(v)) scores[c].email += 2;
        else if (/^https?:\/\//i.test(v) || /\.[a-z]{2,}(\/|$)/i.test(v)) scores[c].website += 1;
        else if (/^[A-Za-z][A-Za-z .'\-]{1,40}$/.test(v) && !/\d{3,}/.test(v)) scores[c].name += 1;
      }
    }
    const best = (key) => {
      let idx = -1, bestScore = 0;
      scores.forEach((s, i) => { if (s[key] > bestScore && colMap[key] == null) { bestScore = s[key]; idx = i; } });
      return bestScore > 0 ? idx : -1;
    };
    if (colMap.email == null) {
      const i = best('email');
      if (i >= 0) colMap.email = i;
    }
    if (colMap.name == null) {
      const i = best('name');
      if (i >= 0 && i !== colMap.email) colMap.name = i;
    }
    if (colMap.website == null) {
      const i = best('website');
      if (i >= 0 && i !== colMap.email && i !== colMap.name) colMap.website = i;
    }
  }

  // Still no email column? Fall back to flat extraction
  if (colMap.email == null) {
    const flat = rows.flat().join('\n');
    const emails = extractEmails(flat);
    // Report addresses that appeared more than once in the file.
    const counts = new Map();
    for (const m of flat.match(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g) || []) {
      const e = m.toLowerCase();
      counts.set(e, (counts.get(e) || 0) + 1);
    }
    const duplicates = [...counts].filter(([, n]) => n > 1).map(([e]) => e);
    return { emails, nameMap: {}, siteMap: {}, duplicates };
  }

  const emails = [];
  const nameMap = {};
  const siteMap = {};
  const duplicates = [];
  const seen = new Set();

  for (let r = start; r < rows.length; r++) {
    const row = rows[r];
    let email = String(row[colMap.email] || '').trim().toLowerCase();
    // Sometimes the cell has extra text; try to extract
    if (email && !isEmail(email)) {
      const found = extractEmails(email);
      email = found[0] || '';
    }
    if (!email || !isEmail(email)) continue;
    if (seen.has(email)) { duplicates.push(email); continue; }
    seen.add(email);
    emails.push(email);

    if (colMap.name != null) {
      const n = String(row[colMap.name] || '').trim();
      if (n && n.toLowerCase() !== email) nameMap[email] = n.slice(0, 80);
    }
    if (colMap.website != null) {
      let w = String(row[colMap.website] || '').trim();
      if (w) {
        w = w.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').slice(0, 120);
        if (w) siteMap[email] = w;
      }
    }
  }

  return { emails, nameMap, siteMap, duplicates: [...new Set(duplicates)] };
}

