// Rule-based writing helpers (no external AI). Preserves {name}/{website} tags.
const SPAM = {
  'free': 2, '100% free': 4, 'act now': 4, 'limited time': 3, 'click here': 4, 'buy now': 4, 'order now': 3,
  'guarantee': 2, 'guaranteed': 2, 'no obligation': 3, 'earn money': 4, 'make money': 4, 'extra cash': 4, 'cash': 2,
  'urgent': 3, 'congratulations': 3, 'winner': 4, 'you have won': 5, 'risk-free': 3, 'discount': 2, 'cheap': 3,
  'credit card': 3, 'lottery': 5, 'prize': 3, 'dear friend': 4, 'once in a lifetime': 4, 'double your': 4,
  'no cost': 3, 'special promotion': 3, 'apply now': 3, 'call now': 3, 'instant': 2, 'miracle': 4, 'viagra': 6,
  'unsecured': 3, 'bonus': 2, 'weight loss': 4, 'work from home': 3, 'investment': 2, 'this is not spam': 5, '$$$': 5,
};
function spamCheck(subject = '', body = '') {
  const text = `${subject}\n${body}`;
  const lower = text.toLowerCase();
  const hits = [];
  let score = 0;
  for (const [k, w] of Object.entries(SPAM)) {
    const re = new RegExp(`(^|[^a-z])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`, 'i');
    if (re.test(lower)) { hits.push({ phrase: k, weight: w }); score += w; }
  }
  const tips = [];
  const caps = (text.match(/\b[A-Z]{4,}\b/g) || []).filter((w) => w !== 'ELITE');
  if (caps.length) { score += Math.min(6, caps.length * 2); tips.push(`Avoid ALL-CAPS words (${caps.slice(0, 3).join(', ')})`); }
  const bangs = (text.match(/!/g) || []).length;
  if (bangs > 2) { score += bangs; tips.push('Too many exclamation marks'); }
  const links = (text.match(/https?:\/\//gi) || []).length;
  if (links > 2) { score += links; tips.push('Many links raise spam scores. Keep to one or none in a first email'); }
  if (hits.length) tips.unshift(`Replace trigger phrases: ${hits.map((h) => `"${h.phrase}"`).join(', ')}`);
  const level = score >= 10 ? 'high' : score >= 4 ? 'medium' : 'low';
  if (!tips.length) tips.push('No common spam triggers found');
  return { score, level, hits, tips };
}

const TYPOS = { teh: 'the', recieve: 'receive', definately: 'definitely', seperate: 'separate', occured: 'occurred', wich: 'which',
  adress: 'address', untill: 'until', thier: 'their', alot: 'a lot', buisness: 'business', beleive: 'believe', freind: 'friend',
  tommorow: 'tomorrow', accomodate: 'accommodate', collegue: 'colleague', experiance: 'experience', wierd: 'weird', im: "I'm", dont: "don't", cant: "can't" };
function grammarCheck(text = '') {
  let out = text;
  const changes = [];
  const apply = (re, fn, label) => { const before = out; out = out.replace(re, fn); if (out !== before) changes.push(label); };
  apply(/[ \t]{2,}/g, ' ', 'Removed double spaces');
  apply(/ +([,.!?;:])/g, '$1', 'Removed space before punctuation');
  apply(/([,;:])(?=[A-Za-z])/g, '$1 ', 'Added space after punctuation');
  // Collapse accidental doubled words ("the the"), but leave the handful of words
  // that can legitimately repeat in normal English ("had had", "that that") alone.
  const LEGIT_REPEAT = new Set(['had', 'that']);
  apply(/\b(\w+)\s+\1\b/gi, (m, w) => (LEGIT_REPEAT.has(w.toLowerCase()) ? m : w), 'Removed repeated words');
  apply(/\bi\b(?!['’])/g, 'I', 'Capitalised "I"');
  apply(/\b(teh|recieve|definately|seperate|occured|wich|adress|untill|thier|alot|buisness|beleive|freind|tommorow|accomodate|collegue|experiance|wierd|im|dont|cant)\b/gi,
    (m) => TYPOS[m.toLowerCase()] || m, 'Fixed common spelling mistakes');
  // Capitalise sentence starts (skip {tags})
  apply(/(^|[.!?]\s+|\n\s*)([a-z])/g, (m, a, b) => a + b.toUpperCase(), 'Capitalised sentence starts');
  return { text: out, changes, changed: out !== text };
}

const SWAPS = [
  ['I came across', ['I stumbled on', 'I recently found', 'I noticed']],
  ['really impressed by', ['genuinely impressed with', 'a big fan of', 'struck by']],
  ['what you\'re building', ['the work you are doing', 'what your team is building', 'what you have put together']],
  ['reaching out', ['getting in touch', 'writing to you', 'dropping you a note']],
  ['I wanted to', ['I would love to', 'I\'d like to', 'I hoped to']],
  ['Let me know', ['Tell me', 'Feel free to reply', 'Just say the word']],
  ['Thanks', ['Thank you', 'Appreciate it', 'Many thanks']],
  ['Hi ', ['Hello ', 'Hey ', 'Hey there, ']],
  ['quick question', ['short question', 'one quick thing', 'a brief question']],
  ['help', ['support', 'assist', 'work with']],
];
function rephrase(text = '', n = 3) {
  const variants = [];
  for (let i = 0; i < n; i++) {
    let out = text;
    for (const [from, alts] of SWAPS) {
      // Word-boundary guards only at the very edges of `from`, not around any space
      // inside it, so "help" never matches inside "helpful" while multi-word phrases
      // like "I came across" still match normally.
      const re = new RegExp(`(?<![A-Za-z0-9_])${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9_])`, 'gi');
      out = out.replace(re, (m) => {
        const alt = alts[i % alts.length];
        return m[0] === m[0].toUpperCase() ? alt.charAt(0).toUpperCase() + alt.slice(1) : alt;
      });
    }
    if (!variants.includes(out)) variants.push(out);
  }
  return variants;
}

function analyzeSubject(subject = '') {
  const s = subject.trim();
  let score = 50;
  const tips = [];
  if (!s) return { score: 0, tips: ['Subject is empty. Optional, but subjects raise open rates'] };
  const len = s.length;
  if (len >= 25 && len <= 60) score += 20; else if (len < 15) { score -= 10; tips.push('Very short. Aim for 25 to 60 characters'); } else if (len > 70) { score -= 15; tips.push('Too long. Mobile inboxes cut subjects around 60 characters'); }
  if (/\{(name|website)\}/i.test(s)) score += 15; else tips.push('Add {name} or {website} to personalise');
  if (/\?$/.test(s)) score += 5;
  const sp = spamCheck(s, '');
  if (sp.hits.length) { score -= 10 * sp.hits.length; tips.push(`Remove trigger words: ${sp.hits.map((h) => h.phrase).join(', ')}`); }
  if (/[A-Z]{4,}/.test(s)) { score -= 10; tips.push('Avoid ALL-CAPS'); }
  if ((s.match(/!/g) || []).length > 1) { score -= 8; tips.push('Use at most one exclamation mark'); }
  score = Math.max(0, Math.min(100, score));
  if (!tips.length) tips.push('Looks good');
  return { score, tips };
}

const DOMAIN_FIX = { 'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.cm': 'gmail.com', 'gamil.com': 'gmail.com',
  'yahooo.com': 'yahoo.com', 'yaho.com': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'hotmal.com': 'hotmail.com', 'hotmial.com': 'hotmail.com', 'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com' };
function smartFixEmails(raw = '') {
  let t = String(raw)
    .replace(/\s*[\[(]\s*at\s*[\])]\s*/gi, '@').replace(/\s+at\s+(?=[\w-]+\s*(?:\.|dot))/gi, '@')
    .replace(/\s*[\[(]\s*dot\s*[\])]\s*/gi, '.').replace(/\s+dot\s+/gi, '.')
    .replace(/mailto:/gi, '');
  const found = t.match(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g) || [];
  const fixed = [];
  const out = [];
  const seen = new Set();
  for (const f of found) {
    let e = f.toLowerCase().replace(/^[.\-_]+|[.\-_]+$/g, '');
    const [local, dom] = e.split('@');
    if (DOMAIN_FIX[dom]) { const nf = `${local}@${DOMAIN_FIX[dom]}`; fixed.push({ from: e, to: nf }); e = nf; }
    if (!seen.has(e)) { seen.add(e); out.push(e); }
  }
  return { emails: out, fixed, duplicatesRemoved: found.length - out.length };
}

module.exports = { spamCheck, grammarCheck, rephrase, analyzeSubject, smartFixEmails };
