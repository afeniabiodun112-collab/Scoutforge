'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileUp, ClipboardPaste, Globe, Trash2, Download, Crown } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useAuth, useUi } from '@/components/Providers';
import { Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { cx, fmtDate } from '@/lib/utils';

const ICON = { paste: ClipboardPaste, file: FileUp, urls: Globe };

function History() {
  const router = useRouter();
  const { user } = useAuth();
  const { toast, promptUpgrade } = useUi();
  const [tab, setTab] = useState('uploads');
  const [ups, setUps] = useState(null);
  const [saved, setSaved] = useState(null);
  const elite = user.plan.isElite;

  const load = useCallback(() => {
    api('/uploads').then((r) => setUps(r.uploads)).catch(() => setUps([]));
    if (elite) api('/campaign/saved').then((r) => setSaved(r.campaigns)).catch(() => setSaved([])); else setSaved([]);
  }, [elite]);
  useEffect(() => { load(); }, [load]);

  async function reuse(id) {
    try { const r = await api(`/uploads/${id}`); localStorage.setItem('sc_import', JSON.stringify({ emails: r.upload.emails })); router.push('/dashboard/'); }
    catch (e) { toast(e.message, 'error'); }
  }
  async function loadCampaign(id) {
    try { await api(`/campaign/saved/${id}/load`, { method: 'POST' }); toast('Campaign loaded'); router.push('/dashboard/'); } catch (e) { toast(e.message, 'error'); }
  }
  const delUp = (id) => api(`/uploads/${id}`, { method: 'DELETE' }).then(load).catch((e) => toast(e.message, 'error'));
  const delCamp = (id) => api(`/campaign/saved/${id}`, { method: 'DELETE' }).then(load).catch((e) => toast(e.message, 'error'));

  return (
    <div className="space-y-4 pb-4">
      <div className="flex gap-1 rounded-2xl border border-line bg-card p-1.5">
        {[['uploads', 'Uploads'], ['saved', 'Saved campaigns']].map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={cx('flex-1 rounded-xl py-2.5 text-sm font-semibold', tab === k ? 'bg-bg text-ink ring-1 ring-line' : 'text-muted')}>{l}</button>)}
      </div>
      <section className="card">
        {tab === 'uploads' && (!ups ? <div className="flex justify-center py-10"><Spinner className="h-6 w-6 text-muted" /></div> : ups.length === 0 ? <p className="py-10 text-center text-sm text-muted">Nothing yet. Each time you generate links, the list is recorded here.</p> : (
          <div className="divide-y divide-line">{ups.map((u) => { const Icon = ICON[u.source] || ClipboardPaste; return (
            <div key={u._id} className="flex items-center gap-3 py-3 text-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent"><Icon className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1"><div className="truncate font-semibold">{u.filename || (u.source === 'urls' ? 'Scouted from websites' : 'Pasted list')}</div><div className="text-xs text-muted">{u.count} emails · {fmtDate(u.createdAt)}</div></div>
              <button onClick={() => reuse(u._id)} className="btn btn-ghost px-3 py-1.5 text-xs">Reuse</button>
              <button onClick={() => delUp(u._id)} aria-label="Delete" className="rounded-lg p-2 text-bad hover:bg-bad/10"><Trash2 className="h-4 w-4" /></button>
            </div>); })}</div>))}
        {tab === 'saved' && (!elite ? (
          <div className="py-8 text-center"><p className="text-sm text-muted">Saving campaigns is an Elite feature.</p><button onClick={() => promptUpgrade('Saved campaigns are')} className="btn btn-primary mt-4"><Crown className="h-4 w-4" /> Upgrade to Elite</button></div>
        ) : !saved ? <div className="flex justify-center py-10"><Spinner className="h-6 w-6 text-muted" /></div> : saved.length === 0 ? <p className="py-10 text-center text-sm text-muted">No saved campaigns. Use “Save Campaign” on the dashboard.</p> : (
          <div className="divide-y divide-line">{saved.map((c) => (
            <div key={c.id} className="flex items-center gap-3 py-3 text-sm"><div className="min-w-0 flex-1"><div className="truncate font-semibold">{c.name}</div><div className="text-xs text-muted">{c.count} emails · {c.sent} opened · {fmtDate(c.createdAt)}</div></div>
              <button onClick={() => loadCampaign(c.id)} className="btn btn-ghost px-3 py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> Load</button>
              <button onClick={() => delCamp(c.id)} aria-label="Delete" className="rounded-lg p-2 text-bad hover:bg-bad/10"><Trash2 className="h-4 w-4" /></button></div>))}</div>))}
      </section>
    </div>
  );
}
export default function UploadHistoryPage() { return <AppShell back title="Upload History" subtitle="Your recent lists and saved campaigns"><History /></AppShell>; }
