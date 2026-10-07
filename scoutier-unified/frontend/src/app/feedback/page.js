'use client';
import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useUi } from '@/components/Providers';
import { Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { cx } from '@/lib/utils';

function Feedback() {
  const { toast } = useUi();
  const [type, setType] = useState('idea');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true);
    try { await api('/feedback', { method: 'POST', body: { type, message } }); setDone(true); setMessage(''); } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  }
  if (done) return <div className="card py-10 text-center"><CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-ok" /><h2 className="text-xl font-bold">Thank you!</h2><p className="mt-1 text-sm text-muted">Your feedback was sent.</p><button onClick={() => setDone(false)} className="btn btn-ghost mt-5">Send more</button></div>;
  return (
    <form onSubmit={submit} className="card space-y-4">
      <div className="flex gap-2">{[['idea', 'Idea'], ['bug', 'Bug'], ['general', 'Other']].map(([k, l]) => <button type="button" key={k} onClick={() => setType(k)} className={cx('rounded-xl px-4 py-2 text-sm font-semibold', type === k ? 'bg-accent text-on-accent' : 'bg-surface text-muted')}>{l}</button>)}</div>
      <textarea required minLength={5} maxLength={4000} rows={7} className="input scroll-thin" placeholder="Tell us what's working, what's broken, or what you'd like to see…" value={message} onChange={(e) => setMessage(e.target.value)} />
      <button className="btn btn-primary w-full py-3" disabled={busy}>{busy && <Spinner />} Send feedback</button>
    </form>
  );
}
export default function FeedbackPage() { return <AppShell back title="Feedback" subtitle="Help us improve Scoutforge"><Feedback /></AppShell>; }
