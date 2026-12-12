'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Search, LayoutDashboard, BarChart3, Send, Lock, Unlock, Crown, Save, Globe, ClipboardPaste, Sparkles, XCircle, BadgeCheck, ShieldCheck,
  Shuffle, Pencil, FileText, Feather, AlertCircle, RefreshCcw, Eye, Layers, Clock, Play, MoreVertical, RotateCcw, Link2, FileUp, Copy,
  Download, Trash2, Check, Plus, X, Info, Pause, CheckCircle2,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useAuth, useUi } from '@/components/Providers';
import { Modal, Toggle, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { queueMark, flushOutbox } from '@/lib/outbox';

const sendMark = (m) => api('/campaign/mark', { method: 'POST', body: { index: m.index, email: m.email, status: m.status } });
import { buildMailto, copyText, cx, download, extractEmails, fmtDate, isEmail, parseEmails, parseSpreadsheet, splitTokens, nameFromEmail, personalize } from '@/lib/utils';


const DEFAULT_SUBJECT = 'Quick question about {website}';
const DEFAULT_BODY = "Hi {name},\n\nI came across {website} and was really impressed by what you're building.";
const REMOVE_REASON = {
  sent: 'Already emailed before',
  duplicate: 'Duplicate in this list',
  invalid: 'Not a valid address',
  domain: "Domain can't receive email",
};
// Split raw textarea input into unique valid addresses, repeated addresses and
// malformed tokens. Unlike parseEmails, nothing is silently discarded.
function parseUnique(text) {
  const seen = new Set(); const unique = []; const duplicates = []; const invalid = [];
  for (const t of splitTokens(text)) {
    const e = t.toLowerCase();
    if (!isEmail(e)) { if (e.includes('@')) invalid.push(e); continue; }
    if (seen.has(e)) { duplicates.push(e); continue; }
    seen.add(e); unique.push(e);
  }
  return { unique, duplicates, invalid };
}
const load = (k, d) => { try { return { ...d, ...(JSON.parse(localStorage.getItem(k)) || {}) }; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

/* ---------- small building blocks ---------- */
function Card({ icon: Icon, title, right, children, className, iconClass = 'text-accent' }) {
  return (
    <section className={cx('card', className)}>
      {(title || right) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-lg font-bold">{Icon && <Icon className={cx('h-5 w-5', iconClass)} />}{title}</div>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}
function Locked({ on, label = 'Elite Feature', sub = 'Upgrade to unlock this feature', onUpgrade, blur, children, button = true }) {
  if (!on) return children;
  return (
    <div className="relative">
      <div className={cx('pointer-events-none select-none opacity-50', blur && 'blur-[3px]')} aria-hidden>{children}</div>
      <button type="button" onClick={onUpgrade} className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-bg/40 text-center backdrop-blur-[1px]">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent/20 text-accent"><Lock className="h-5 w-5" /></span>
        <span className="font-bold">{label}</span>
        <span className="text-sm text-muted">{sub}</span>
        {button && <span className="btn btn-primary mt-1 px-4 py-2"><Crown className="h-4 w-4" /> Upgrade</span>}
      </button>
    </div>
  );
}
const Tag = ({ children, onClick, disabled }) => (
  <button type="button" disabled={disabled} onClick={onClick} className="rounded-lg border border-accent/30 bg-accent/10 px-2.5 py-1 font-mono text-xs text-accent hover:bg-accent/20 disabled:opacity-50">+ {children}</button>
);

function insertAt(ref, value, setValue, tag, max) {
  const el = ref.current;
  const s = el?.selectionStart ?? value.length, e = el?.selectionEnd ?? value.length;
  const next = (value.slice(0, s) + tag + value.slice(e)).slice(0, max);
  setValue(next);
  requestAnimationFrame(() => { if (el) { el.focus(); el.setSelectionRange(s + tag.length, s + tag.length); } });
}

/* ---------- global search (Elite) ---------- */
function GlobalSearch() {
  const { user } = useAuth();
  const { promptUpgrade } = useUi();
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const elite = user.plan.isElite;
  useEffect(() => {
    if (!elite || q.trim().length < 2) { setRes(null); return; }
    const t = setTimeout(() => api(`/tools/search?q=${encodeURIComponent(q.trim())}`).then((r) => setRes(r.results)).catch(() => setRes([])), 350);
    return () => clearTimeout(t);
  }, [q, elite]);
  return (
    <div className="relative">
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3" onClick={() => !elite && promptUpgrade('Global search')}>
        <Search className="h-5 w-5 shrink-0 text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} readOnly={!elite} placeholder="search emails globally for…" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted" />
        {!elite && <span className="pill shrink-0 bg-accent/15 text-accent"><Crown className="mr-1 h-3 w-3" />Elite</span>}
        {q && elite && <button onClick={() => setQ('')} aria-label="Clear"><X className="h-4 w-4 text-muted" /></button>}
      </div>
      {res && (
        <div className="scroll-thin absolute inset-x-0 top-14 z-50 max-h-72 overflow-y-auto rounded-2xl border border-line bg-card shadow-2xl">
          {res.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted">No matches in your uploads or campaigns</p>}
          {res.map((r) => (<div key={r.email} className="flex items-center justify-between gap-3 border-b border-line/60 px-4 py-2.5 text-sm last:border-0"><span className="truncate">{r.email}</span><span className="shrink-0 text-xs text-muted">{r.where}</span></div>))}
        </div>
      )}
    </div>
  );
}

/* ---------- page ---------- */
export default function DashboardPage() {
  return <AppShell searchSlot={<GlobalSearch />}><Dashboard /></AppShell>;
}

function Dashboard() {
  const { user, setUser, refresh } = useAuth();
  const { toast, promptUpgrade } = useUi();
  const isElite = user.plan.isElite;
  const limit = user.usage.dailyLimit;
  const used = user.usage.emailsToday;

  const [tab, setTab] = useState('dashboard');
  const [mode, setMode] = useState('emails');
  const [emailsRaw, setEmailsRaw] = useState('');
  const [urlsRaw, setUrlsRaw] = useState('');
  const [siteMap, setSiteMap] = useState({});
  const [nameMap, setNameMap] = useState({});
  const [fileName, setFileName] = useState('');
  const [source, setSource] = useState('paste');

  const [subject, setSubject] = useState(DEFAULT_SUBJECT);
  const [body, setBody] = useState(DEFAULT_BODY);
  const [multi, setMulti] = useState(false);
  const [enhanced, setEnhanced] = useState(true);
  const [templates, setTemplates] = useState([]);
  const [tplLimit, setTplLimit] = useState(2);
  const [tplLoading, setTplLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [lock, setLock] = useState(false);
  const [rot, setRot] = useState({ on: false, every: 20 });
  const [delay, setDelay] = useState(3);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(200);
  const [autoOn, setAutoOn] = useState(false);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState('');
  const [modal, setModal] = useState(null);
  const [menu, setMenu] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [removed, setRemoved] = useState([]);

  const subjectRef = useRef(null); const bodyRef = useRef(null); const fileRef = useRef(null);
  const itemsRef = useRef(items); itemsRef.current = items;
  const cfgRef = useRef({}); cfgRef.current = { from, to, delay, rot };
  // Auto-Scout runs entirely off refs so React re-renders (from visibility change
  // refreshing user stats) never cancel the timer or reset the index.
  const campaignKey = `sc_campaign_${user?.id || user?.email || 'current'}`;
  const autoKey = `${campaignKey}_auto`;
  const auto = useRef({ timer: null, idx: 0, since: 0, wake: null, running: false, paused: false, waitingIndex: null, leftPage: false, launchedAt: 0 });
  // Mirrors auto.current.waitingIndex into React state purely so the "waiting for your
  // return" panel re-renders when it changes — reading a ref during render doesn't
  // subscribe to updates, so the panel used to go stale.
  const [waitingIndex, setWaitingIndexState] = useState(null);
  const setWaiting = useCallback((i) => { auto.current.waitingIndex = i; setWaitingIndexState(i); }, []);
  // Keep local persistence deliberately tiny: the server remains the source of campaign content;
  // localStorage only remembers which addresses were sent, keyed by email (never by list
  // position), so a regenerated/reordered list, a lost response, or a second device can
  // never land a stale "sent" flag on the wrong — or a fresh — contact.
  const persistCampaign = useCallback((next) => {
    const sentEmails = next.filter((x) => x.status === 'sent').map((x) => x.email);
    save(campaignKey, { sentEmails, savedAt: Date.now() });
  }, [campaignKey]);
  const persistAuto = useCallback(() => save(autoKey, { running: auto.current.running, paused: auto.current.paused, idx: auto.current.idx, since: auto.current.since, waitingIndex: auto.current.waitingIndex, from, to, delay, rot }), [autoKey, from, to, delay, rot]);

  /* ---- load + persist ---- */
  const loadServer = useCallback((force = false) => {
    // Never let a background focus/remount sync overwrite an active local Auto-Scout
    // queue — `force` is only passed once, on mount, before Auto-Scout has been let
    // to start, so the list is always loaded before anything can call it "running".
    if (!force && auto.current.running) return Promise.resolve();
    api('/templates').then((r) => { setTemplates(r.templates); setTplLimit(r.limit); }).catch(() => {}).finally(() => setTplLoading(false));
    return api('/campaign/active').then((r) => {
      const serverItems = r.items || [];
      let savedSent = new Set();
      try {
        const saved = JSON.parse(localStorage.getItem(campaignKey) || '{}');
        if (Array.isArray(saved.sentEmails)) savedSent = new Set(saved.sentEmails);
      } catch {}
      const merged = serverItems.map((x) => ({
        ...x,
        status: x.status === 'sent' || savedSent.has(x.email) ? 'sent' : 'pending',
      }));
      itemsRef.current = merged;
      setItems(merged);
      persistCampaign(merged);
      // Repair server-side status that was missed while the app/browser was suspended.
      merged.forEach((x, i) => { if (x.status === 'sent' && serverItems[i]?.status !== 'sent') syncMark(i, 'sent', x.email); });
      if (merged.length) setTo((t) => (t === 200 ? Math.max(merged.length, 1) : t));
    }).catch(() => toast('Could not load your list. Pull down to retry.', 'error'));
  }, [campaignKey, persistCampaign, toast]);
  useEffect(() => {
    const d = load('sc_draft', {}); const s = load('sc_settings', {});
    if (d.emailsRaw) setEmailsRaw(d.emailsRaw); if (d.urlsRaw) setUrlsRaw(d.urlsRaw);
    if (d.subject !== undefined) setSubject(d.subject); if (d.body !== undefined) setBody(d.body); if (d.multi) setMulti(true);
    if (s.lock) setLock(true); if (s.rot) setRot(s.rot); if (s.delay) setDelay(s.delay);
    // Don't mark Auto-Scout "running" yet, even if it was running before a restart: the
    // list hasn't loaded, so tick() would see an empty array, decide the campaign is
    // "finished", and wipe this saved session. Stash what we'd restore and only apply
    // it once loadServer(true) below has actually populated the list.
    let interrupted = null;
    try {
      const savedAuto = JSON.parse(localStorage.getItem(autoKey) || 'null');
      if (savedAuto?.running) {
        if (savedAuto.from) setFrom(Number(savedAuto.from));
        if (savedAuto.to) setTo(Number(savedAuto.to));
        if (savedAuto.delay) setDelay(Number(savedAuto.delay));
        if (savedAuto.rot) setRot(savedAuto.rot);
        interrupted = {
          idx: Number(savedAuto.idx) || 0,
          since: Number(savedAuto.since) || 0,
          waitingIndex: Number.isInteger(savedAuto.waitingIndex) ? savedAuto.waitingIndex : null,
        };
      }
    } catch {}
    try {
      const imp = JSON.parse(localStorage.getItem('sc_import') || 'null');
      if (imp) { setEmailsRaw(imp.emails.join('\n')); if (imp.subject) setSubject(imp.subject); if (imp.body) setBody(imp.body); setSource('paste'); localStorage.removeItem('sc_import'); toast(`Imported ${imp.emails.length} emails`); }
    } catch {}
    setHydrated(true);
    loadServer(true).then(() => {
      if (!interrupted) return;
      // Resume automatically — no blocking "did you send it?" prompt. We can't know for
      // certain whether Send was tapped before the restart, but tapping the link was
      // already the signal of intent, so we assume it went through and keep Auto-Scout
      // moving. If the guess was wrong, the per-row undo (↺) puts that one contact back
      // to pending and frees the address again — a one-tap correction beats pausing
      // every single email on a device where backgrounding reliably kills the page.
      auto.current.running = true;
      auto.current.paused = false;
      auto.current.idx = interrupted.idx;
      auto.current.since = interrupted.since;
      setWaiting(null);
      setAutoOn(true);
      setPaused(false);
      if (interrupted.waitingIndex !== null) {
        const i = interrupted.waitingIndex;
        const it = itemsRef.current[i];
        if (it && it.status !== 'sent') {
          const next = itemsRef.current.map((x, k) => (k === i ? { ...x, status: 'sent' } : x));
          itemsRef.current = next; setItems(next); persistCampaign(next);
          syncMark(i, 'sent');
        }
        auto.current.idx = i + 1;
        toast(`Auto-Scout resumed — assumed email #${i + 1} was sent. Wasn't sent? Tap ↺ next to it to undo and reopen it.`, 'ok');
      } else {
        toast('Auto-Scout resumed from where it left off.', 'ok');
      }
      persistAuto();
      tick();
    });
    const r = () => { if (!auto.current.running) loadServer(); }; window.addEventListener('sc:refresh', r);
    return () => {
      window.removeEventListener('sc:refresh', r);
      // A dashboard remount must not mean 'Stop'. Preserve the queue/index so the
      // next mount can resume Auto-Scout instead of restarting at the beginning.
      if (auto.current.running) {
        clearTimeout(auto.current.timer);
        auto.current.timer = null;
        try { auto.current.wake?.release(); } catch {}
        auto.current.wake = null;
        try { persistAuto(); } catch {}
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignKey, autoKey]);
  useEffect(() => { if (hydrated) save('sc_draft', { emailsRaw: emailsRaw.length < 200000 ? emailsRaw : '', urlsRaw, subject, body, multi }); }, [hydrated, emailsRaw, urlsRaw, subject, body, multi]);

  // Drain anything left in the local outbox whenever we get a chance: on load (in case
  // the last session ended before a write made it out), whenever the browser comes back
  // online, and on a slow background interval as a catch-all.
  useEffect(() => {
    const flush = () => { flushOutbox(sendMark).catch(() => {}); };
    flush();
    window.addEventListener('online', flush);
    const t = setInterval(() => { if (navigator.onLine !== false) flush(); }, 20000);
    return () => { window.removeEventListener('online', flush); clearInterval(t); };
  }, []);

  // Flush the latest Auto-Scout position to localStorage right before the OS can kill
  // this page — which, on many Android phones, is exactly what backgrounding it to open
  // the mail app triggers — not just on ordinary blur/visibility events, so a resume
  // never has to fall back further than necessary.
  useEffect(() => {
    const flush = () => { if (auto.current.running) { try { persistAuto(); } catch {} } };
    document.addEventListener('freeze', flush);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('freeze', flush);
      window.removeEventListener('pagehide', flush);
    };
  }, [persistAuto]);
  useEffect(() => { if (hydrated) save('sc_settings', { lock, rot, delay }); }, [hydrated, lock, rot, delay]);
  const sentSignature = useMemo(() => items.map((x, i) => x.status === 'sent' ? i : '').filter((x) => x !== '').join(','), [items]);
  useEffect(() => { if (hydrated && items.length) persistCampaign(items); }, [hydrated, sentSignature, persistCampaign]);
  useEffect(() => { if (!hydrated) return; persistAuto(); }, [hydrated, autoOn, paused, from, to, delay, rot, persistAuto]);

  /* ---- derived ---- */
  const tokens = splitTokens(emailsRaw);
  const valid = parseEmails(emailsRaw);
  const sentNow = items.filter((i) => i.status === 'sent').length;
  const pending = items.length - sentNow;
  const pct = items.length ? Math.round((sentNow / items.length) * 100) : 0;
  const gate = (label, fn) => () => (isElite ? fn() : promptUpgrade(label));
  const err = (e) => toast(e.message, 'error');

  /* ---- input helpers ---- */
  const pasteInto = async (setter, append) => {
    try { const t = await navigator.clipboard.readText(); setter((p) => (append && p ? p + '\n' + t : t)); }
    catch { toast('Allow clipboard access, or paste manually', 'error'); }
  };
  // Ask the server which addresses were already emailed, then drop them (plus
  // in-list duplicates and malformed tokens) so nobody can be contacted twice.
  const stripSent = useCallback(async (text) => {
    const { unique, duplicates, invalid } = parseUnique(text);
    let sent = new Map();
    if (unique.length) {
      try {
        const r = await api('/tools/sent-check', { method: 'POST', body: { emails: unique } });
        sent = new Map((r.sent || []).map((x) => [x.email, x.sentAt]));
      } catch { /* offline: fall back to local checks only */ }
    }
    const keep = []; const dropped = [];
    for (const e of unique) {
      if (sent.has(e)) dropped.push({ email: e, reason: 'sent', sentAt: sent.get(e) });
      else keep.push(e);
    }
    for (const e of duplicates) dropped.push({ email: e, reason: 'duplicate' });
    for (const e of invalid) dropped.push({ email: e, reason: 'invalid' });
    return { keep, dropped };
  }, []);
  const applyStrip = useCallback(async (text) => {
    const { keep, dropped } = await stripSent(text);
    setRemoved(dropped);
    if (!dropped.length) return;
    setEmailsRaw(keep.join('\n'));
    const already = dropped.filter((d) => d.reason === 'sent').length;
    toast(`${dropped.length} removed${already ? ` · ${already} already emailed` : ''}`);
  }, [stripSent, toast]);
  const pasteEmails = async () => {
    try {
      const t = await navigator.clipboard.readText();
      const next = (emailsRaw.trim() ? emailsRaw.replace(/\s+$/, '') + '\n' : '') + t;
      setEmailsRaw(next);
      await applyStrip(next);
    } catch { toast('Allow clipboard access, or paste manually', 'error'); }
  };
  const onEmailsPaste = (e) => {
    const pasted = e.clipboardData?.getData('text') || '';
    if (!pasted.trim()) return;
    e.preventDefault();
    const el = e.currentTarget;
    const start = el.selectionStart ?? emailsRaw.length;
    const end = el.selectionEnd ?? emailsRaw.length;
    const next = emailsRaw.slice(0, start) + pasted + emailsRaw.slice(end);
    setEmailsRaw(next);
    applyStrip(next);
  };
  const validate = async () => {
    const { keep, dropped } = await stripSent(emailsRaw);
    setEmailsRaw(keep.join('\n'));
    setRemoved(dropped);
    toast(`${keep.length} valid · ${dropped.length} removed`);
  };
  const clearAll = () => { setEmailsRaw(''); setRemoved([]); setSiteMap({}); setNameMap({}); setFileName(''); setSource('paste'); };

  async function verify() {
    if (!valid.length) return toast('Add emails first', 'error');
    setBusy('verify');
    try {
      const { unique, duplicates, invalid } = parseUnique(emailsRaw);
      const r = await api('/tools/verify', { method: 'POST', body: { emails: unique } });
      setEmailsRaw(r.valid.join('\n'));
      const sentAt = r.sentAt || {};
      setRemoved([
        ...(r.alreadySent || []).map((e) => ({ email: e, reason: 'sent', sentAt: sentAt[e] })),
        ...(r.invalid || []).map((e) => ({ email: e, reason: 'domain' })),
        ...duplicates.map((e) => ({ email: e, reason: 'duplicate' })),
        ...invalid.map((e) => ({ email: e, reason: 'invalid' })),
      ]);
      const parts = [];
      if (r.invalid.length) parts.push(`${r.invalid.length} removed (domain cannot receive email)`);
      if (r.alreadySent?.length) parts.push(`${r.alreadySent.length} removed (already emailed before)`);
      toast(parts.length ? parts.join(' · ') : 'All domains can receive email');
    } catch (e) { err(e); } finally { setBusy(''); }
  }
  async function smartFix() {
    setBusy('fix');
    try {
      const r = await api('/tools/ai-fix', { method: 'POST', body: { text: emailsRaw } });
      const { keep, dropped } = await stripSent(r.emails.join('\n'));
      setEmailsRaw(keep.join('\n'));
      setRemoved(dropped);
      toast(`${keep.length} emails · ${r.fixed.length} typos fixed · ${r.duplicatesRemoved} duplicates removed${dropped.length ? ` · ${dropped.length} removed` : ''}`);
    } catch (e) { err(e); } finally { setBusy(''); }
  }
  async function scout() {
    const urls = splitTokens(urlsRaw);
    if (!urls.length) return toast('Add website URLs first', 'error');
    setBusy('scout');
    try {
      const r = await api('/tools/scout', { method: 'POST', body: { urls } });
      const map = { ...siteMap }; const found = [];
      r.results.forEach((x) => x.emails.forEach((e) => { map[e] = x.website; found.push(e); }));
      setSiteMap(map);
      const merged = Array.from(new Set([...parseEmails(emailsRaw), ...found]));
      const { keep, dropped } = await stripSent(merged.join('\n'));
      setEmailsRaw(keep.join('\n'));
      setRemoved(dropped);
      setSource('urls'); setMode('emails');
      toast(`Found ${found.length} emails on ${r.results.filter((x) => x.emails.length).length}/${r.results.length} sites${dropped.length ? ` · ${dropped.length} removed` : ''}`);
    } catch (e) { err(e); } finally { setBusy(''); }
  }
  async function handleFile(file) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast('File too large (max 5MB)', 'error');
    setBusy('file');
    try {
      let parsed;
      if (/\.xlsx$/i.test(file.name)) {
        const { default: readXlsx } = await import('read-excel-file');
        const rows = await readXlsx(file);
        parsed = parseSpreadsheet(rows);
      } else if (/\.(csv|txt)$/i.test(file.name)) {
        const text = await file.text();
        // Prefer structured parse when it looks like a spreadsheet; otherwise flat extract
        if (/\t|,|;/.test(text) || text.includes('\n')) {
          parsed = parseSpreadsheet(text);
          // If structured parse found nothing useful, fall back to flat
          if (!parsed.emails.length) {
            const found = extractEmails(text);
            parsed = { emails: found, nameMap: {}, siteMap: {} };
          }
        } else {
          const found = extractEmails(text);
          parsed = { emails: found, nameMap: {}, siteMap: {} };
        }
      } else {
        throw new Error('Use a .csv, .txt or .xlsx file');
      }
      const { emails: found, nameMap: fileNames, siteMap: fileSites, duplicates: fileDuplicates = [] } = parsed;
      if (!found.length) throw new Error('No email addresses found in that file');
      const existing = parseEmails(emailsRaw);
      const existingSet = new Set(existing);
      const merged = Array.from(new Set([...existing, ...found]));
      const { keep, dropped } = await stripSent(merged.join('\n'));
      // Duplicates inside the file, plus addresses already sitting in the box.
      const alreadyInList = found.filter((e) => existingSet.has(e));
      const listed = new Set(dropped.map((d) => d.email));
      const dupes = [...new Set([...fileDuplicates, ...alreadyInList])].filter((e) => !listed.has(e));
      const allRemoved = [...dropped, ...dupes.map((e) => ({ email: e, reason: 'duplicate' }))];
      setEmailsRaw(keep.join('\n'));
      setRemoved(allRemoved);
      if (Object.keys(fileNames).length) {
        setNameMap((prev) => ({ ...prev, ...fileNames }));
      }
      if (Object.keys(fileSites).length) {
        setSiteMap((prev) => ({ ...prev, ...fileSites }));
      }
      setFileName(file.name);
      setSource('file');
      const named = Object.keys(fileNames).length;
      const note = allRemoved.length ? ` · ${allRemoved.length} removed` : '';
      toast(named
        ? `Added ${keep.length} emails (${named} with names) from ${file.name}${note}`
        : `Added ${keep.length} emails from ${file.name}${note}`);
    } catch (e) { err(e); } finally { setBusy(''); if (fileRef.current) fileRef.current.value = ''; }
  }


  /* ---- templates ---- */
  async function addTemplate(name) {
    try { const r = await api('/templates', { method: 'POST', body: { name, subject, body } }); setTemplates((t) => [...t, r.template]); toast('Template saved'); setModal(null); }
    catch (e) { if (e.code === 'TEMPLATE_LIMIT') { setModal(null); promptUpgrade('More templates are'); } else err(e); }
  }
  const delTemplate = (id) => api(`/templates/${id}`, { method: 'DELETE' }).then(() => setTemplates((t) => t.filter((x) => x._id !== id))).catch(err);
  const resetTemplates = () => { if (templates.length && confirm('Delete all saved templates?')) api('/templates', { method: 'DELETE' }).then(() => { setTemplates([]); toast('Templates reset'); }).catch(err); };

  /* ---- generate ---- */
  async function generate() {
    if (!valid.length) return toast('Add at least one valid email', 'error');
    if (!body.trim()) return toast('Write a message first', 'error');
    if (pending > 0 && !confirm(`You still have ${pending} unopened emails. Replace the current list?`)) return;
    setBusy('gen');
    try {
      let variants;
      if (multi) {
        variants = [{ subject, body }, ...templates.map((t) => ({ subject: t.subject || subject, body: t.body }))];
        if (isElite && enhanced && variants.length < 3) {
          try { const r = await api('/tools/rephrase', { method: 'POST', body: { text: body } }); r.variants.filter((v) => v !== body).slice(0, 3 - variants.length).forEach((v) => variants.push({ subject, body: v })); } catch {}
        }
      }
      const r = await api('/campaign/generate', { method: 'POST', body: { emails: valid, subject, body, websites: siteMap, names: nameMap, variants, source, filename: fileName || undefined } });

      if (r.skipped?.length) {
        setRemoved((prev) => {
          const seen = new Set(prev.map((x) => x.email));
          return [...prev, ...r.skipped.filter((e) => !seen.has(e)).map((e) => ({ email: e, reason: 'sent' }))];
        });
        setEmailsRaw((prev) => parseEmails(prev).filter((e) => !r.skipped.includes(e)).join('\n'));
      }
      stopAuto(); setItems(r.items); persistCampaign(r.items); setUser(r.user); setFrom(1); setTo(r.items.length); setFilter('all');
      const skippedNote = r.skipped?.length ? ` · ${r.skipped.length} already emailed` : '';
      toast((r.truncated ? `Generated ${r.items.length}. Daily limit of ${r.limit} reached` : `Generated ${r.items.length} email links`) + skippedNote);
      setTimeout(() => document.getElementById('list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
    } catch (e) { err(e); refresh(); } finally { setBusy(''); }
  }

  /* ---- open + auto-scout ---- */
  function syncMark(i, status, email = itemsRef.current[i]?.email) {
    // Never reload or replace dashboard state because the user is returning from
    // Gmail, and never make the UI wait on this. The write lands in a durable local
    // queue first (survives the tab being killed outright) and is flushed to the
    // server in the background, retrying for as long as it takes. Keyed by email (not
    // list position), so a late or retried request can't land on the wrong contact
    // once the list has been regenerated or reordered.
    if (!email) return;
    queueMark(email, status, i).then(() => flushOutbox(sendMark));
  }
  function openItem(i, { auto: isAuto = false } = {}) {
    const it = itemsRef.current[i]; if (!it) return;
    // Auto-Scout is one-at-a-time. Opening the external mail app pauses the scout;
    // the next item is released automatically only after Scoutforge detects that the
    // dashboard became active again. We never pre-mark future emails.
    if (isAuto) {
      setWaiting(i);
      auto.current.leftPage = false;
      auto.current.launchedAt = Date.now();
      clearTimeout(auto.current.timer);
      auto.current.timer = null;
      persistAuto();
    } else {
      const wasPending = it.status === 'pending';
      const next = itemsRef.current.map((x, k) => (k === i ? { ...x, status: 'sent' } : x));
      itemsRef.current = next; setItems(next); persistCampaign(next);
      if (wasPending) syncMark(i, 'sent');
    }
    const a = document.createElement('a'); a.href = buildMailto(it.email, it.subject, it.body); document.body.appendChild(a); a.click(); a.remove();
  }
  function undoItem(i) {
    const next = itemsRef.current.map((x, k) => (k === i ? { ...x, status: 'pending' } : x));
    itemsRef.current = next; setItems(next); persistCampaign(next);
    syncMark(i, 'pending');
  }
  function stopAuto() {
    clearTimeout(auto.current.timer);
    auto.current.timer = null;
    auto.current.running = false;
    auto.current.paused = false;
    setWaiting(null);
    auto.current.leftPage = false;
    auto.current.launchedAt = 0;
    try { auto.current.wake?.release(); } catch {}
    auto.current.wake = null;
    setAutoOn(false);
    setPaused(false);
    try { localStorage.removeItem(autoKey); } catch {}
  }
  function tick() {
    if (!auto.current.running) return; // stopped externally
    // Never open/mark another email while the current compose window is awaiting
    // the user's explicit Send confirmation.
    if (auto.current.waitingIndex !== null) return;
    const c = cfgRef.current;
    const list = itemsRef.current; // always current via ref
    const end = Math.min(Number(c.to) || list.length, list.length);
    let i = auto.current.idx;
    while (i < end && list[i] && list[i].status === 'sent') i++;
    if (i >= end) { stopAuto(); toast('Auto-Scout finished'); return; }
    if (c.rot.on && auto.current.since >= c.rot.every) {
      clearTimeout(auto.current.timer);
      auto.current.paused = true;
      setPaused(true);
      return;
    }
    auto.current.since += 1;
    openItem(i, { auto: true });
    // Do NOT schedule another email here. The next email is released only after
    // the user returns from Gmail and confirms that Send was pressed.
    persistAuto();
  }
  async function startAuto() {
    if (!items.length) return toast('Generate your email links first', 'error');
    if (!pending) return toast('Nothing pending to open', 'error');
    const f = Math.max(1, Number(from) || 1);
    auto.current.idx = f - 1;
    auto.current.since = 0;
    auto.current.running = true;
    auto.current.paused = false;
    setWaiting(null);
    setAutoOn(true);
    setPaused(false);
    persistAuto();
    // IMPORTANT: open the first mailto synchronously from the user's click.
    // Awaiting wakeLock first can consume Android/Chrome's transient user activation,
    // causing the programmatic mailto link to be blocked instead of opening Gmail.
    tick();
    try {
      const wl = await navigator.wakeLock?.request('screen');
      // The person may have tapped "stop" while this request was still pending;
      // honor that instead of leaving a wake lock held forever with nothing to
      // ever release it.
      if (auto.current.running) auto.current.wake = wl; else wl?.release();
    } catch {}
  }
  // Called automatically when the user returns from the external mail app.
  // A normal web page cannot securely inspect Gmail's Send button, so the reliable
  // boundary is: email opened -> dashboard leaves -> dashboard becomes active again.
  const handleAutoReturn = useCallback(() => {
    if (!auto.current.running || auto.current.waitingIndex === null || !auto.current.leftPage) return;
    const i = auto.current.waitingIndex;
    const it = itemsRef.current[i];
    if (!it) { setWaiting(null); auto.current.leftPage = false; persistAuto(); return; }
    const wasPending = it.status === 'pending';
    const next = itemsRef.current.map((x, k) => (k === i ? { ...x, status: 'sent' } : x));
    itemsRef.current = next; setItems(next); persistCampaign(next);
    if (wasPending) syncMark(i, 'sent');
    auto.current.idx = i + 1;
    setWaiting(null);
    auto.current.leftPage = false;
    auto.current.launchedAt = 0;
    persistAuto();
    const d = Math.max(1, Number(cfgRef.current.delay) || 3);
    auto.current.timer = setTimeout(tick, d * 1000);
  }, [persistAuto, persistCampaign]);

  const resumeAuto = () => {
    auto.current.since = 0;
    auto.current.paused = false;
    setPaused(false);
    persistAuto();
    tick();
  };

  useEffect(() => {
    const markLeft = () => {
      if (auto.current.running && auto.current.waitingIndex !== null) auto.current.leftPage = true;
    };
    const maybeReturn = () => {
      if (!auto.current.running || auto.current.waitingIndex === null || !auto.current.leftPage) return;
      // Let the browser finish its focus/visibility transition before advancing.
      setTimeout(() => handleAutoReturn(), 150);
    };
    const onVisibility = () => document.visibilityState === 'hidden' ? markLeft() : maybeReturn();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', markLeft);
    window.addEventListener('focus', maybeReturn);
    window.addEventListener('pageshow', maybeReturn);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', markLeft);
      window.removeEventListener('focus', maybeReturn);
      window.removeEventListener('pageshow', maybeReturn);
    };
  }, [handleAutoReturn]);

  /* ---- list actions ---- */
  async function bulk(action) {
    setMenu(false);
    if (action === 'clear' && !confirm('Clear the generated list?')) return;
    try { const r = await api('/campaign/bulk', { method: 'POST', body: { action } }); setItems(r.items); persistCampaign(r.items); setUser(r.user); if (action === 'clear') { stopAuto(); try { localStorage.removeItem(campaignKey); } catch {} } } catch (e) { err(e); }
  }
  const copyList = async (onlyPending) => {
    setMenu(false);
    const t = items.filter((i) => !onlyPending || i.status === 'pending').map((i) => i.email).join('\n');
    toast((await copyText(t)) ? 'Copied to clipboard' : 'Could not copy', 'ok');
  };
  const exportCsv = () => {
    setMenu(false);
    download('scoutforge-campaign.csv', 'email,name,website,status\n' + items.map((i) => [i.email, i.name, i.website, i.status === 'sent' ? 'opened' : 'not opened'].join(',')).join('\n'));
  };

  /* ---- Elite writing tools ---- */
  async function runTool(kind) {
    setBusy(kind);
    try {
      if (kind === 'grammar') setModal({ type: 'grammar', data: await api('/tools/grammar', { method: 'POST', body: { text: body } }) });
      if (kind === 'spam') setModal({ type: 'spam', data: await api('/tools/spam', { method: 'POST', body: { subject, body } }) });
      if (kind === 'rephrase') setModal({ type: 'rephrase', data: await api('/tools/rephrase', { method: 'POST', body: { text: body } }) });
      if (kind === 'subject') setModal({ type: 'subject', data: await api('/tools/analyze-subject', { method: 'POST', body: { subject } }) });
      if (kind === 'test') { const r = await api('/tools/test-email', { method: 'POST', body: { subject, body } }); toast(r.skipped ? 'Email service is not configured on the server' : `Test email sent to ${user.email}`, r.skipped ? 'error' : 'ok'); }
    } catch (e) { err(e); } finally { setBusy(''); }
  }
  async function saveCampaign(name) {
    try { await api('/campaign/saved', { method: 'POST', body: { name } }); toast('Campaign saved'); setModal(null); } catch (e) { err(e); }
  }
  const previewData = () => {
    const email = (items[0]?.email) || valid[0] || 'sample@example.com';
    const d = {
      name: (nameMap[email] && String(nameMap[email]).trim()) || nameFromEmail(email),
      website: siteMap[email] || email.split('@')[1],
      email,
    };
    return { to: email, subject: personalize(subject, d), body: personalize(body, d) };
  };


  const filtered = items.map((it, i) => ({ ...it, i })).filter((it) => filter === 'all' || (filter === 'sent' ? it.status === 'sent' : it.status === 'pending'));

  const isUnlimited = user.usage?.isUnlimited;
  const limitReached = !isUnlimited && used >= limit;

  return (
    <div className="space-y-4 pb-6">
      {/* tabs */}
      <div className="flex gap-1 rounded-2xl border border-line bg-card p-1.5">
        {[['dashboard', LayoutDashboard, 'Dashboard'], ['analytics', BarChart3, 'Analytics']].map(([k, Icon, label]) => (
          <button key={k} onClick={() => setTab(k)} className={cx('flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition', tab === k ? 'bg-bg text-ink shadow ring-1 ring-line' : 'text-muted hover:text-ink')}>
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {tab === 'analytics' && (
        <div className="space-y-4">
          <Card icon={BarChart3} title="Today">
            <div className="mb-1.5 flex justify-between text-sm"><span className="text-muted">Daily limit used</span><span className="font-semibold">{used} {isUnlimited ? '/ Unlimited' : `/ ${limit}`}</span></div>
            <div className="h-2.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-accent transition-all" style={{ width: isUnlimited ? '100%' : `${Math.min(100, (used / limit) * 100)}%` }} /></div>
          </Card>
          <div className="grid grid-cols-3 gap-3">
            {[[user.usage.totalSent, 'Total opened'], [user.usage.daysActive, 'Days active'], [items.length, 'In campaign']].map(([n, l]) => (
              <div key={l} className="card text-center"><div className="text-2xl font-extrabold">{n.toLocaleString()}</div><div className="text-xs text-muted">{l}</div></div>
            ))}
          </div>
          <Card icon={Layers} title="Current campaign">
            {items.length ? (<>
              <div className="mb-2 flex h-3 overflow-hidden rounded-full bg-line"><div className="bg-warn" style={{ width: `${pct}%` }} /><div className="bg-ok" style={{ width: `${100 - pct}%` }} /></div>
              <div className="flex justify-between text-sm"><span className="text-warn">Opened {sentNow}</span><span className="text-ok">Not opened {pending}</span></div>
              <p className="mt-3 text-xs text-muted">Opened means the email was opened in your email app. It does not confirm delivery.</p>
            </>) : <p className="py-4 text-center text-sm text-muted">Generate email links to see campaign stats.</p>}
          </Card>
        </div>
      )}

      {tab === 'dashboard' && (<>
        {/* Fast Mail Send */}
        <Card title={<span className="text-ok"><Send className="mr-2 inline h-5 w-5 -translate-y-0.5" />Fast Mail Send</span>}>
          <button className="btn btn-ghost mb-4 w-full" onClick={gate('Saving campaigns', () => setModal({ type: 'save' }))}>
            <Save className="h-4 w-4" /> Save Campaign {!isElite && <Lock className="h-3.5 w-3.5 text-muted" />}
          </button>
          <div className="rounded-2xl border border-line p-3">
            <div className="mb-3 inline-flex rounded-xl border border-line p-1">
              <button onClick={() => setMode('emails')} className={cx('rounded-lg px-4 py-1.5 text-sm font-semibold', mode === 'emails' ? 'bg-accent text-on-accent' : 'text-muted')}>Emails</button>
              <button onClick={() => (isElite ? setMode('urls') : promptUpgrade('URL scouting'))} className={cx('flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-sm font-semibold', mode === 'urls' ? 'bg-accent text-on-accent' : 'text-muted')}><Globe className="h-4 w-4" />URLs {!isElite && <Lock className="h-3 w-3" />}</button>
            </div>
            {mode === 'emails' ? (<>
              <div className="mb-3 flex justify-end gap-2">
                <button className="btn btn-ghost px-3 py-2" disabled={lock} onClick={pasteEmails}><ClipboardPaste className="h-4 w-4" /> Paste</button>
                <button className="btn border border-accent/30 bg-accent/10 px-3 py-2 text-accent hover:bg-accent/20" disabled={lock || busy === 'fix'} onClick={gate('AI Smart Fix', smartFix)}>
                  {busy === 'fix' ? <Spinner /> : <Sparkles className="h-4 w-4" />} AI Smart Fix {!isElite && <Lock className="h-3.5 w-3.5" />}
                </button>
              </div>
              <textarea value={emailsRaw} onPaste={onEmailsPaste} onChange={(e) => { setEmailsRaw(e.target.value); if (source === 'urls') setSource('paste'); }} rows={5} disabled={lock} placeholder="Paste emails: one per line, or separated by commas" className="input scroll-thin resize-y font-mono" />
              {removed.length > 0 && (
                <div className="mt-3 rounded-2xl border border-bad/40 bg-bad/5 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-bad">
                      <XCircle className="h-4 w-4" /> Removed ({removed.length})
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => copyText(removed.map((r) => r.email).join('\n')).then((ok) => toast(ok ? 'Removed emails copied' : 'Copy failed', ok ? 'ok' : 'error'))} className="rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:text-ink"><Copy className="mr-1 inline h-3 w-3" />Copy</button>
                      <button type="button" onClick={() => setRemoved([])} className="rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:text-ink"><X className="mr-1 inline h-3 w-3" />Dismiss</button>
                    </div>
                  </div>
                  <ul className="scroll-thin max-h-44 space-y-1 overflow-y-auto pr-1">
                    {removed.map((r, i) => (
                      <li key={`${r.email}-${i}`} className="flex items-start justify-between gap-3 text-xs">
                        <span className="min-w-0 break-all font-mono text-ink/90">{r.email}</span>
                        <span className="shrink-0 text-right text-bad/90">{REMOVE_REASON[r.reason]}{r.reason === 'sent' && r.sentAt ? ` · ${fmtDate(r.sentAt)}` : ''}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-3 flex items-center gap-3 text-sm">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-ok/15 px-2.5 py-1 font-semibold text-ok"><CheckCircle2 className="h-4 w-4" /> Valid: {valid.length}</span>
                <span className="text-muted">Total: {tokens.length}</span>
              </div>
            </>) : (<>
              <textarea value={urlsRaw} onChange={(e) => setUrlsRaw(e.target.value)} rows={4} placeholder={'Paste website URLs, one per line\nexample.com\nhttps://another-site.org'} className="input scroll-thin resize-y font-mono" />
              <button onClick={scout} disabled={busy === 'scout'} className="btn btn-primary mt-3 w-full">{busy === 'scout' ? <Spinner /> : <Globe className="h-4 w-4" />} Scout emails from sites</button>
              <p className="mt-2 text-xs text-muted">Reads public pages (up to 10 sites at a time) and collects published contact emails. Each email gets its site as {'{website}'}.</p>
            </>)}
            <div className="mt-3 space-y-2 rounded-2xl border border-line p-2.5">
              <button onClick={validate} disabled={lock || mode !== 'emails'} className="btn btn-primary w-full py-3"><ShieldCheck className="h-5 w-5" /> Validate</button>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={clearAll} disabled={lock} className="btn btn-ghost text-bad"><XCircle className="h-4 w-4" /> Clear</button>
                <button onClick={verify} disabled={lock || busy === 'verify'} className="btn btn-ghost">{busy === 'verify' ? <Spinner /> : <BadgeCheck className="h-4 w-4" />} Verify</button>
              </div>
            </div>
            <p className="mt-3 flex items-center gap-2 text-sm text-muted"><Info className="h-4 w-4" /> Daily limit: {used} / {limit} emails</p>
          </div>
        </Card>

        {/* Multi-message */}
        <Card>
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-start gap-3"><Shuffle className="mt-1 h-5 w-5 shrink-0 text-accent" />
              <div><div className="text-lg font-bold">Multi-Message Generation</div><div className="text-sm text-muted">A different subject and body on consecutive emails. Uses your saved templates{isElite ? ' plus AI variants' : ''}.</div></div></div>
            <Toggle on={multi} onChange={setMulti} disabled={lock} label="Multi-message generation" />
          </div>
        </Card>

        {/* Subject */}
        <Card icon={Pencil} title="Subject" iconClass="text-warn">
          <button className="btn btn-ghost mb-3 px-3 py-2" disabled={lock} onClick={() => pasteInto(setSubject, false)}><ClipboardPaste className="h-4 w-4" /> Paste</button>
          <input ref={subjectRef} value={subject} maxLength={200} disabled={lock} onChange={(e) => setSubject(e.target.value)} className="input py-3" placeholder="Subject line" />
          <div className="mt-3 rounded-xl border border-dashed border-line p-3">
            <div className="flex flex-wrap items-center gap-2"><span className="text-xs font-bold uppercase tracking-wider text-muted">Insert</span>
              <Tag disabled={lock} onClick={() => insertAt(subjectRef, subject, setSubject, '{name}', 200)}>{'{name}'}</Tag><Tag disabled={lock} onClick={() => insertAt(subjectRef, subject, setSubject, '{website}', 200)}>{'{website}'}</Tag></div>
            <p className="mt-2 text-xs text-muted">name from email, website from scout</p>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
            <button className="btn btn-ghost px-3 py-2" disabled={busy === 'subject'} onClick={gate('Subject analysis', () => runTool('subject'))}>
              {busy === 'subject' ? <Spinner /> : <BarChart3 className="h-4 w-4" />} Analyze Subject {!isElite && <Lock className="h-3.5 w-3.5 text-muted" />}</button>
            <span className="text-sm text-muted">Optional · {subject.length}/200</span>
          </div>
        </Card>

        {/* Message */}
        <Card icon={FileText} title="Message" iconClass="text-ok">
          <button className="btn btn-ghost mb-3 px-3 py-2" disabled={lock} onClick={() => pasteInto(setBody, false)}><ClipboardPaste className="h-4 w-4" /> Paste</button>
          <textarea ref={bodyRef} value={body} maxLength={2000} disabled={lock} onChange={(e) => setBody(e.target.value)} rows={7} className="input scroll-thin resize-y py-3" placeholder="Write your message…" />
          <div className="mt-3 rounded-xl border border-dashed border-line p-3">
            <div className="flex flex-wrap items-center gap-2"><span className="text-xs font-bold uppercase tracking-wider text-muted">Insert</span>
              <Tag disabled={lock} onClick={() => insertAt(bodyRef, body, setBody, '{name}', 2000)}>{'{name}'}</Tag><Tag disabled={lock} onClick={() => insertAt(bodyRef, body, setBody, '{website}', 2000)}>{'{website}'}</Tag></div>
            <p className="mt-2 text-xs text-muted">name from email, website from scout</p>
          </div>
          <p className="mt-2 text-right text-sm text-muted">{body.length}/2000</p>

          <div className="mt-3">
            <Locked on={!isElite} onUpgrade={() => promptUpgrade('AI writing tools')}>
              <div className="rounded-2xl border border-line p-3">
                <div className="mb-3 flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-accent" /> AI writing tools</div>
                <div className="space-y-2">
                  <button className="btn btn-ghost w-full" onClick={() => runTool('grammar')} disabled={busy === 'grammar'}>{busy === 'grammar' ? <Spinner /> : <Feather className="h-4 w-4" />} Grammar Check</button>
                  <button className="btn btn-ghost w-full" onClick={() => runTool('spam')} disabled={busy === 'spam'}>{busy === 'spam' ? <Spinner /> : <AlertCircle className="h-4 w-4" />} Check for Spam Triggers</button>
                  <button className="btn btn-ghost w-full" onClick={() => runTool('rephrase')} disabled={busy === 'rephrase'}>{busy === 'rephrase' ? <Spinner /> : <RefreshCcw className="h-4 w-4" />} Rephrase Message</button>
                </div>
              </div>
            </Locked>
          </div>
          <div className="mt-3 space-y-2">
            <button className="btn btn-ghost w-full py-3" onClick={gate('Preview', () => setModal({ type: 'preview' }))}><Eye className="h-4 w-4" /> Preview {!isElite && <Lock className="h-3.5 w-3.5 text-muted" />}</button>
            <button className="btn btn-ghost w-full py-3" disabled={busy === 'test'} onClick={gate('Test email', () => runTool('test'))}>{busy === 'test' ? <Spinner /> : <Send className="h-4 w-4" />} Test Email {!isElite && <Lock className="h-3.5 w-3.5 text-muted" />}</button>
            <button className="btn btn-primary w-full py-3.5 text-base" disabled={busy === 'gen' || limitReached} onClick={generate}>{busy === 'gen' ? <Spinner /> : <Send className="h-5 w-5" />} {limitReached ? 'Daily limit reached' : 'Generate Email Links'}</button>
          </div>
        </Card>

        {/* Smart File Upload */}
        <Card icon={FileUp} title="Smart File Upload">
          <Locked on={!isElite} blur sub="Click to upgrade" button={false} onUpgrade={() => promptUpgrade('Smart File Upload')}>
            <div onDragOver={(e) => { e.preventDefault(); setDropping(true); }} onDragLeave={() => setDropping(false)} onDrop={(e) => { e.preventDefault(); setDropping(false); handleFile(e.dataTransfer.files?.[0]); }}
              className={cx('rounded-2xl border-2 border-dashed p-8 text-center transition', dropping ? 'border-accent bg-accent/10' : 'border-line')}>
              <FileUp className="mx-auto mb-2 h-9 w-9 text-muted" />
              <p className="text-sm text-muted">Drop a CSV, TXT or Excel (.xlsx) file here</p>
              <button className="btn btn-ghost mt-3" onClick={() => fileRef.current?.click()} disabled={busy === 'file' || lock}>{busy === 'file' ? <Spinner /> : null} Choose file</button>
              <input ref={fileRef} type="file" accept=".csv,.txt,.xlsx" hidden onChange={(e) => handleFile(e.target.files?.[0])} />
              {fileName && <p className="mt-3 text-xs text-ok">Last file: {fileName}</p>}
            </div>
          </Locked>
        </Card>

        {/* Smart Templates */}
        <Card icon={Copy} title="Smart Templates" right={<span className="text-sm text-muted">{templates.length}/{tplLimit}</span>}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <button onClick={() => (isElite ? setEnhanced(!enhanced) : promptUpgrade('AI enhanced variants are'))} title="When Multi-Message is on, add reworded variants of your message"
              className={cx('rounded-full px-3 py-1.5 text-sm font-semibold', isElite && enhanced ? 'bg-accent/15 text-accent' : 'bg-line/50 text-muted')}>
              <Sparkles className="mr-1 inline h-3.5 w-3.5" />AI enhanced {!isElite && <Lock className="ml-1 inline h-3 w-3" />}</button>
            <button className="btn btn-ghost px-3 py-2" disabled={lock} onClick={() => setModal({ type: 'template' })}><Plus className="h-4 w-4" /> Add template</button>
          </div>
          {tplLoading ? <p className="flex items-center justify-center gap-2 py-8 text-muted"><Spinner /> Loading templates…</p>
            : templates.length === 0 ? <p className="py-6 text-center text-sm text-muted">No templates yet. Write a subject and message, then tap “Add template”.</p>
            : <div className="space-y-2">{templates.map((t) => (
              <div key={t._id} className="rounded-xl border border-line p-3">
                <div className="flex items-center justify-between gap-2"><div className="min-w-0"><div className="truncate font-semibold">{t.name}</div><div className="truncate text-xs text-muted">{t.subject || '(no subject)'}</div></div>
                  <div className="flex shrink-0 gap-1"><button className="btn btn-ghost px-3 py-1.5 text-xs" disabled={lock} onClick={() => { setSubject(t.subject); setBody(t.body); toast('Template applied'); }}>Use</button>
                    <button aria-label="Delete template" className="rounded-lg p-2 text-bad hover:bg-bad/10" onClick={() => delTemplate(t._id)}><Trash2 className="h-4 w-4" /></button></div></div>
              </div>))}</div>}
          <button onClick={resetTemplates} className="btn btn-ghost mt-3 w-full"><RefreshCcw className="h-4 w-4" /> Reset templates</button>
        </Card>

        {/* Live dashboard */}
        <Card icon={LayoutDashboard} title="Live Dashboard" right={<span className="inline-flex items-center gap-1.5 rounded-full bg-warn/15 px-3 py-1 text-sm font-semibold text-warn"><span className="h-2 w-2 animate-pulse rounded-full bg-warn" />Live</span>}>
          <div className="grid grid-cols-3 gap-3">
            {[[Play, 'text-ok bg-ok/15', user.usage.totalSent, 'Sent'], [Clock, 'text-warn bg-warn/15', pending, 'Remaining'], [Layers, 'text-accent bg-accent/15', items.length, 'Generated']].map(([Icon, c, n, l]) => (
              <div key={l} className="rounded-2xl border border-line p-3"><span className={cx('mb-3 flex h-10 w-10 items-center justify-center rounded-xl', c)}><Icon className="h-5 w-5" /></span>
                <div className="text-2xl font-extrabold">{n.toLocaleString()}</div><div className="text-sm text-muted">{l}</div></div>
            ))}
          </div>
          <div className="mb-1.5 mt-5 flex justify-between text-sm text-muted"><span>Campaign progress</span><span className="font-semibold text-ink">{pct}%</span></div>
          <div className="h-2.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${pct}%` }} /></div>
        </Card>

        {/* Lock mode + rotation + list + auto-scout */}
        <Card className="space-y-4" >
          <div className="flex items-center gap-3">
            <button onClick={() => setLock(!lock)} className={cx('inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold', lock ? 'bg-warn text-black' : 'bg-orange-500 text-white')}>{lock ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />} Lock Mode</button>
            <span className="text-sm text-muted">{lock ? 'Settings are locked' : 'Prevent accidental changes'}</span>
          </div>

          <div className="rounded-2xl border border-line p-4">
            <div className="flex items-center justify-between"><span className="font-semibold">Sender Rotation</span><Toggle on={rot.on} disabled={lock} onChange={(v) => setRot({ ...rot, on: v })} label="Sender rotation" /></div>
            <p className="mt-1.5 text-sm text-muted">You change the account in your email app. Scoutforge only counts when to move on.</p>
            {rot.on && <div className="mt-3 flex items-center gap-2 text-sm"><span className="text-muted">Switch account every</span>
              <input type="number" min={1} max={500} disabled={lock} value={rot.every} onChange={(e) => setRot({ ...rot, every: Math.max(1, Number(e.target.value) || 1) })} className="input w-20 px-2 py-1.5 text-center" /><span className="text-muted">emails</span></div>}
          </div>

          <div id="list" className="scroll-mt-32">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-lg font-bold"><Link2 className="h-5 w-5 text-accent" /> Generated Emails</div>
              <div className="relative">
                <button onClick={() => setMenu(!menu)} aria-label="List actions" className="rounded-xl border border-line p-2.5 hover:bg-surface"><MoreVertical className="h-5 w-5" /></button>
                {menu && (<>
                  <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} />
                  <div className="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-2xl border border-line bg-card shadow-2xl">
                    {[[Copy, 'Copy all emails', () => copyList(false)], [Copy, 'Copy pending emails', () => copyList(true)], [Download, 'Export CSV', exportCsv], [Check, 'Mark all as opened', () => bulk('mark_all_sent')], [RotateCcw, 'Reset all to not opened', () => bulk('reset')], [Trash2, 'Clear list', () => bulk('clear')]].map(([Icon, label, fn], k) => (
                      <button key={label} disabled={!items.length || (lock && k > 2)} onClick={fn} className={cx('flex w-full items-center gap-3 px-4 py-3 text-sm hover:bg-surface disabled:opacity-40', k === 5 && 'text-bad')}><Icon className="h-4 w-4" />{label}</button>))}
                  </div></>)}
              </div>
            </div>
            <p className="mt-3 text-sm text-muted">Green is not opened. Yellow is opened. Sent does not confirm delivery.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[['all', `All (${items.length})`], ['sent', `Sent (${sentNow})`], ['pending', `Pending (${pending})`]].map(([k, label]) => (
                <button key={k} disabled={lock && k !== filter} onClick={() => (k === 'all' || isElite ? setFilter(k) : promptUpgrade('Filtering by status'))}
                  className={cx('inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold', filter === k ? 'bg-accent/15 text-accent' : 'bg-surface text-muted')}>{label}{k !== 'all' && !isElite && <Lock className="h-3.5 w-3.5" />}</button>))}
            </div>
          </div>

          <div className="rounded-2xl border border-line p-4">
            <div className="flex items-center gap-3"><Toggle on={autoOn} onChange={(v) => (v ? startAuto() : stopAuto())} label="Auto-Scout" /><span className="text-lg font-bold">Auto-Scout</span></div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted">Delay:</span>
              {[2, 3, 5, 10].map((d) => <button key={d} disabled={lock} onClick={() => setDelay(d)} className={cx('rounded-lg px-3 py-1.5 font-semibold disabled:opacity-60', delay === d ? 'bg-accent/15 text-accent' : 'bg-surface text-muted')}>{d}s</button>)}
              <input type="number" min={1} max={120} disabled={lock} value={delay} onChange={(e) => setDelay(Math.min(120, Math.max(1, Number(e.target.value) || 1)))} className="input w-16 px-2 py-1.5 text-center" /><span className="text-muted">s</span>
            </div>
            <div className="mt-3 flex items-center gap-2 text-sm"><span className="text-muted">Range:</span>
              <input type="number" min={1} disabled={lock} value={from} onChange={(e) => setFrom(Math.max(1, Number(e.target.value) || 1))} className="input w-20 px-2 py-1.5 text-center" /><span className="text-muted">to</span>
              <input type="number" min={1} disabled={lock} value={to} onChange={(e) => setTo(Math.max(1, Number(e.target.value) || 1))} className="input w-20 px-2 py-1.5 text-center" /></div>
            {autoOn && !paused && waitingIndex === null && <p className="mt-3 flex items-center gap-2 text-sm text-accent"><Spinner /> Auto-Scout is ready to open the next email.</p>}
            {autoOn && !paused && waitingIndex !== null && (
              <div className="mt-3 rounded-xl border border-accent/40 bg-accent/10 p-3 text-sm">
                <div className="flex items-center gap-2 font-semibold text-accent"><Send className="h-4 w-4" /> Waiting for your return</div>
                <p className="mt-1 text-muted">Finish the current email in Gmail and return to Scoutforge. Auto-Scout will detect your return and then continue with the next email.</p>
              </div>)}
            {paused && (
              <div className="mt-3 rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm">
                <div className="flex items-center gap-2 font-semibold text-warn"><Pause className="h-4 w-4" /> Switch your email account now</div>
                <p className="mt-1 text-muted">You have opened {rot.every} emails. Change the sending account in your email app, then continue.</p>
                <button onClick={resumeAuto} className="btn btn-primary mt-2 px-4 py-2">Continue</button>
              </div>)}
          </div>

          <div className="scroll-thin max-h-[26rem] overflow-y-auto rounded-2xl border border-line px-3 py-1">
            {items.length === 0 && <p className="py-10 text-center text-sm text-muted">Generated email links will appear here.</p>}
            {items.length > 0 && filtered.length === 0 && <p className="py-10 text-center text-sm text-muted">Nothing in this filter.</p>}
            {filtered.map((it) => (
              <div key={it.i} className="flex items-center justify-between gap-2 border-b border-line/50 py-2.5 last:border-0">
                <button onClick={() => openItem(it.i)} className={cx('min-w-0 break-all text-left text-[15px]', it.status === 'sent' ? 'text-warn' : 'text-ok')}>
                  <span className="mr-1.5 opacity-80">{it.i + 1}.</span>{it.email}</button>
                <button aria-label="Mark as not opened" disabled={lock || it.status === 'pending'} onClick={() => undoItem(it.i)} className="shrink-0 rounded-lg p-2 text-accent hover:bg-accent/10 disabled:opacity-30"><RotateCcw className="h-4 w-4" /></button>
              </div>))}
          </div>
          <p className="text-xs text-muted">Tip: the first time, your browser may ask to allow opening your email app. Choose “Always allow” so Auto-Scout can run without prompts.</p>
        </Card>
      </>)}

      {modal?.type === 'save' && <NameModal title="Save campaign" label="Campaign name" action="Save" onClose={() => setModal(null)} onSubmit={saveCampaign} hint={items.length ? `${items.length} emails will be saved.` : 'Generate a campaign first.'} />}
      {modal?.type === 'template' && <NameModal title="Save as template" label="Template name" action="Save template" onClose={() => setModal(null)} onSubmit={addTemplate} hint="Saves your current subject and message." />}
      {modal?.type === 'preview' && (() => { const p = previewData(); return (
        <Modal title="Preview" onClose={() => setModal(null)} wide>
          <div className="rounded-xl border border-line bg-surface p-4 text-sm">
            <div className="text-xs text-muted">To: {p.to}</div>
            <div className="mt-1 font-semibold">{p.subject || '(no subject)'}</div>
            <div className="mt-3 whitespace-pre-wrap border-t border-line pt-3">{p.body}</div>
          </div></Modal>); })()}
      {modal?.type === 'grammar' && (
        <Modal title="Grammar check" onClose={() => setModal(null)} wide>
          {modal.data.changed ? (<>
            <ul className="mb-3 list-inside list-disc text-sm text-muted">{modal.data.changes.map((c) => <li key={c}>{c}</li>)}</ul>
            <div className="whitespace-pre-wrap rounded-xl border border-line bg-surface p-3 text-sm">{modal.data.text}</div>
            <button className="btn btn-primary mt-4 w-full" onClick={() => { setBody(modal.data.text.slice(0, 2000)); setModal(null); toast('Applied'); }}>Apply fixes</button>
          </>) : <p className="text-sm text-muted">No issues found. Nice and clean.</p>}
        </Modal>)}
      {modal?.type === 'spam' && (
        <Modal title="Spam trigger check" onClose={() => setModal(null)}>
          <div className={cx('mb-3 inline-block rounded-lg px-3 py-1 text-sm font-bold uppercase', modal.data.level === 'low' ? 'bg-ok/15 text-ok' : modal.data.level === 'medium' ? 'bg-warn/15 text-warn' : 'bg-bad/15 text-bad')}>{modal.data.level} risk · score {modal.data.score}</div>
          <ul className="list-inside list-disc space-y-1 text-sm text-muted">{modal.data.tips.map((t) => <li key={t}>{t}</li>)}</ul>
        </Modal>)}
      {modal?.type === 'subject' && (
        <Modal title="Subject analysis" onClose={() => setModal(null)}>
          <div className="mb-3 text-3xl font-extrabold">{modal.data.score}<span className="text-base font-medium text-muted"> / 100</span></div>
          <ul className="list-inside list-disc space-y-1 text-sm text-muted">{modal.data.tips.map((t) => <li key={t}>{t}</li>)}</ul>
        </Modal>)}
      {modal?.type === 'rephrase' && (
        <Modal title="Rephrase message" onClose={() => setModal(null)} wide>
          <p className="mb-3 text-xs text-muted">Reworded versions that keep your {'{name}'} and {'{website}'} tags.</p>
          <div className="space-y-3">{modal.data.variants.map((v, k) => (
            <div key={k} className="rounded-xl border border-line p-3"><div className="whitespace-pre-wrap text-sm">{v}</div>
              <button className="btn btn-ghost mt-2 px-3 py-1.5 text-xs" onClick={() => { setBody(v.slice(0, 2000)); setModal(null); toast('Message replaced'); }}>Use this version</button></div>))}
            {!modal.data.variants.length && <p className="text-sm text-muted">Nothing to rephrase yet.</p>}</div>
        </Modal>)}
    </div>
  );
}

function NameModal({ title, label, action, hint, onClose, onSubmit }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={title} onClose={onClose}>
      <label className="label">{label}</label>
      <input autoFocus className="input" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Agency outreach" />
      {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
      <button className="btn btn-primary mt-4 w-full" disabled={busy} onClick={async () => { setBusy(true); await onSubmit(name.trim() || 'Untitled'); setBusy(false); }}>{busy && <Spinner />}{action}</button>
    </Modal>
  );
}
