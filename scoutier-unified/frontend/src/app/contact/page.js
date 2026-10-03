'use client';
import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import StaticPage from '@/components/StaticPage';
import { Spinner } from '@/components/ui';
import { api } from '@/lib/api';

export default function ContactPage() {
  const [f, setF] = useState({ name: '', email: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try { await api('/contact', { method: 'POST', body: f }); setDone(true); } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return (
    <StaticPage title="Contact us">
      <p>Questions, billing problems or feedback? Send us a message and we will reply by email.</p>
      {done ? (
        <div className="card text-center"><CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-ok" /><p className="font-semibold text-ink">Message sent. Thank you!</p></div>
      ) : (
        <form onSubmit={submit} className="card space-y-4">
          {error && <div className="rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-sm text-bad">{error}</div>}
          <div><label className="label">Name</label><input required className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div><label className="label">Email</label><input type="email" required className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
          <div><label className="label">Message</label><textarea required minLength={5} rows={6} className="input" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></div>
          <button className="btn btn-primary w-full py-3" disabled={busy}>{busy && <Spinner />} Send message</button>
        </form>)}
    </StaticPage>
  );
}
