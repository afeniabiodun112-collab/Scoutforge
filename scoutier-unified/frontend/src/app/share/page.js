'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Check, Crown, Send, Inbox, Download, Trash2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useAuth, useUi } from '@/components/Providers';
import { Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { cx, fmtDate, parseEmails } from '@/lib/utils';

function Gate() {
  const router = useRouter();
  return (
    <div className="pt-4 text-center">
      <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-accent/15"><Lock className="h-9 w-9 text-accent" /></div>
      <h1 className="text-3xl font-extrabold leading-tight">Share Email Lists Instantly with Other Elite Members</h1>
      <ul className="mx-auto mt-6 max-w-md space-y-3 text-left text-lg text-muted">
        {['Send curated email lists directly to fellow Elite users', 'Recipients can import lists to their dashboard in one click', 'Include subject lines and message bodies for instant campaigns', 'All lists auto-expire after 5 days for security'].map((t) => (
          <li key={t} className="flex items-start gap-3"><Check className="mt-1 h-5 w-5 shrink-0 text-accent" />{t}</li>))}
      </ul>
      <div className="card mt-8 text-center"><p className="text-lg font-semibold">This feature is available on the Elite plan</p>
        <button onClick={() => router.push('/billing/')} className="btn btn-primary mt-4 px-8 py-3 text-base"><Crown className="h-5 w-5" /> Upgrade to Elite</button></div>
    </div>
  );
}

function Share() {
  const router = useRouter();
  const { toast } = useUi();
  const [tab, setTab] = useState('inbox');
  const [inbox, setInbox] = useState(null);
  const [sent, setSent] = useState(null);
  const [form, setForm] = useState({ toEmail: '', title: '', raw: '', withMessage: true });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api('/share/inbox').then((r) => setInbox(r.lists)).catch(() => setInbox([]));
    api('/share/sent').then((r) => setSent(r.lists)).catch(() => setSent([]));
  }, []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => { // prefill with the current campaign's emails
    api('/campaign/active').then((r) => { if (r.items?.length) setForm((f) => (f.raw ? f : { ...f, raw: r.items.map((i) => i.email).join('\n') })); }).catch(() => {});
  }, []);

  async function send(e) {
    e.preventDefault(); setBusy(true);
    try {
      let subject = '', body = '';
      if (form.withMessage) { try { const d = JSON.parse(localStorage.getItem('sc_draft') || '{}'); subject = d.subject || ''; body = d.body || ''; } catch {} }
      await api('/share', { method: 'POST', body: { toEmail: form.toEmail, title: form.title, emails: parseEmails(form.raw), subject, body } });
      toast('List sent. It expires in 5 days.'); setForm((f) => ({ ...f, toEmail: '', title: '' })); load(); setTab('sent');
    } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  }
  async function importList(id) {
    try {
      const r = await api(`/share/${id}/import`, { method: 'POST' });
      localStorage.setItem('sc_import', JSON.stringify(r)); toast(`${r.emails.length} emails imported`); router.push('/dashboard/');
    } catch (err) { toast(err.message, 'error'); load(); }
  }
  const remove = (id) => api(`/share/${id}`, { method: 'DELETE' }).then(load).catch((e) => toast(e.message, 'error'));

  const List = ({ lists, inboxMode }) => !lists ? <div className="flex justify-center py-10"><Spinner className="h-6 w-6 text-muted" /></div> : lists.length === 0 ? <p className="py-10 text-center text-sm text-muted">{inboxMode ? 'No lists shared with you yet.' : 'You have not shared any lists.'}</p> : (
    <div className="divide-y divide-line">{lists.map((l) => (
      <div key={l.id} className="flex items-center justify-between gap-3 py-3 text-sm">
        <div className="min-w-0"><div className="truncate font-semibold">{l.title}</div><div className="text-xs text-muted">{inboxMode ? `From ${l.fromName} · ` : ''}{l.count} emails{l.hasMessage ? ' · with message' : ''} · expires {fmtDate(l.expiresAt)}</div></div>
        <div className="flex shrink-0 gap-1">{inboxMode && <button onClick={() => importList(l.id)} className="btn btn-primary px-3 py-1.5 text-xs"><Download className="h-3.5 w-3.5" />{l.imported ? 'Import again' : 'Import'}</button>}
          <button onClick={() => remove(l.id)} aria-label="Delete" className="rounded-lg p-2 text-bad hover:bg-bad/10"><Trash2 className="h-4 w-4" /></button></div>
      </div>))}</div>);

  return (
    <div className="space-y-4 pb-4">
      <div className="flex gap-1 rounded-2xl border border-line bg-card p-1.5">
        {[['inbox', Inbox, 'Inbox'], ['send', Send, 'Send'], ['sent', Send, 'Sent']].map(([k, Icon, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cx('flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold', tab === k ? 'bg-bg text-ink ring-1 ring-line' : 'text-muted')}><Icon className="h-4 w-4" />{l}</button>))}
      </div>
      {tab === 'inbox' && <section className="card"><List lists={inbox} inboxMode /></section>}
      {tab === 'sent' && <section className="card"><List lists={sent} /></section>}
      {tab === 'send' && (
        <form onSubmit={send} className="card space-y-4">
          <div><label className="label">Recipient (must be an Elite member)</label><input type="email" required className="input" placeholder="friend@example.com" value={form.toEmail} onChange={(e) => setForm({ ...form, toEmail: e.target.value })} /></div>
          <div><label className="label">List name (optional)</label><input className="input" maxLength={80} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div><label className="label">Emails ({parseEmails(form.raw).length} valid)</label><textarea rows={6} className="input scroll-thin font-mono" placeholder="Paste emails, or generate a campaign first and they appear here" value={form.raw} onChange={(e) => setForm({ ...form, raw: e.target.value })} /></div>
          <label className="flex items-center gap-3 text-sm text-muted"><input type="checkbox" className="h-4 w-4 accent-[rgb(var(--c-accent))]" checked={form.withMessage} onChange={(e) => setForm({ ...form, withMessage: e.target.checked })} /> Include my current subject and message</label>
          <button className="btn btn-primary w-full py-3" disabled={busy}>{busy && <Spinner />} Send list</button>
          <p className="text-center text-xs text-muted">Lists auto-expire after 5 days.</p>
        </form>)}
    </div>
  );
}

function Page() { const { user } = useAuth(); return user.plan.isElite ? <Share /> : <Gate />; }
export default function SharePage() { return <AppShell><Page /></AppShell>; }
