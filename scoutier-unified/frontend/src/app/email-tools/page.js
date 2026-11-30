'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Wand2, ListChecks, BadgeCheck, Copy, Download, Send } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useUi } from '@/components/Providers';
import { Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { copyText, download, parseEmails } from '@/lib/utils';

function Tools() {
  const router = useRouter();
  const { toast } = useUi();
  const [text, setText] = useState('');
  const [out, setOut] = useState([]);
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState('');

  async function extract() {
    setBusy('x');
    try { const r = await api('/tools/extract', { method: 'POST', body: { text } }); setOut(r.emails); setInfo(`${r.emails.length} emails · ${r.fixed.length} typos fixed · ${r.duplicatesRemoved} duplicates removed`); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(''); }
  }
  const dedupe = () => { const l = parseEmails(text).sort(); setOut(l); setInfo(`${l.length} unique valid emails (sorted)`); };
  async function verify() {
    const l = parseEmails(text); if (!l.length) return toast('Paste some emails first', 'error');
    setBusy('v');
    try {
      const r = await api('/tools/verify', { method: 'POST', body: { emails: l } });
      setOut(r.valid);
      const extra = r.alreadySent?.length ? ` · ${r.alreadySent.length} removed (already emailed before)` : '';
      setInfo(`${r.valid.length} deliverable domains · ${r.invalid.length} removed (domain cannot receive email)${extra}`);
    }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(''); }
  }

  return (
    <div className="space-y-4 pb-4">
      <section className="card space-y-3">
        <p className="text-sm text-muted">Paste anything: messy spreadsheets, copied web pages, “name at gmail dot com”. These tools are free on every plan.</p>
        <textarea rows={7} className="input scroll-thin font-mono" placeholder="Paste text containing emails…" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="grid gap-2 sm:grid-cols-3">
          <button className="btn btn-primary" onClick={extract} disabled={!text || busy === 'x'}>{busy === 'x' ? <Spinner /> : <Wand2 className="h-4 w-4" />} Extract &amp; clean</button>
          <button className="btn btn-ghost" onClick={dedupe} disabled={!text}><ListChecks className="h-4 w-4" /> Dedupe &amp; sort</button>
          <button className="btn btn-ghost" onClick={verify} disabled={!text || busy === 'v'}>{busy === 'v' ? <Spinner /> : <BadgeCheck className="h-4 w-4" />} Verify domains</button>
        </div>
      </section>
      {out.length > 0 && (
        <section className="card space-y-3">
          <p className="text-sm font-semibold text-ok">{info}</p>
          <textarea readOnly rows={8} className="input scroll-thin font-mono" value={out.join('\n')} />
          <div className="grid gap-2 sm:grid-cols-3">
            <button className="btn btn-ghost" onClick={async () => toast((await copyText(out.join('\n'))) ? 'Copied' : 'Could not copy')}><Copy className="h-4 w-4" /> Copy</button>
            <button className="btn btn-ghost" onClick={() => download('emails.csv', 'email\n' + out.join('\n'))}><Download className="h-4 w-4" /> CSV</button>
            <button className="btn btn-primary" onClick={() => { localStorage.setItem('sc_import', JSON.stringify({ emails: out })); router.push('/dashboard/'); }}><Send className="h-4 w-4" /> Use in dashboard</button>
          </div>
        </section>)}
    </div>
  );
}
export default function EmailToolsPage() { return <AppShell back title="Email tools" subtitle="Clean, dedupe and verify lists"><Tools /></AppShell>; }
