'use client';
import { useEffect, useState } from 'react';
import { Copy, Check, Share2, Users, Crown, CalendarPlus } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useUi } from '@/components/Providers';
import { Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { copyText, cx, fmtDate } from '@/lib/utils';

function Referrals() {
  const { toast } = useUi();
  const [d, setD] = useState(null);
  const [copied, setCopied] = useState('');
  useEffect(() => { api('/referrals').then(setD).catch((e) => toast(e.message, 'error')); }, [toast]);
  if (!d) return <div className="flex justify-center py-20"><Spinner className="h-6 w-6 text-accent" /></div>;

  const copy = async (what, text) => { if (await copyText(text)) { setCopied(what); setTimeout(() => setCopied(''), 1800); } };
  const msg = `Join me on Scoutforge and start a free trial: ${d.link}`;
  const share = () => (navigator.share ? navigator.share({ title: 'Scoutforge', text: msg, url: d.link }).catch(() => {}) : window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank'));

  return (
    <div className="space-y-4 pb-4">
      <p className="text-lg leading-relaxed text-muted">Invite friends. When 3 of them subscribe to Elite, you earn +1 month free. 7 → +3 months total. 12 → +6 months total. The cycle repeats.</p>
      <section className="card space-y-4">
        <div>
          <label className="label">Your referral code</label>
          <div className="flex gap-2"><div className="input flex-1 font-mono text-lg font-bold tracking-wider text-accent">{d.code}</div>
            <button onClick={() => copy('code', d.code)} className="btn btn-ghost px-4" aria-label="Copy code">{copied === 'code' ? <Check className="h-4 w-4 text-ok" /> : <Copy className="h-4 w-4" />}</button></div>
        </div>
        <div>
          <label className="label">Share link</label>
          <div className="input break-all text-muted">{d.link}</div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button onClick={() => copy('link', d.link)} className="btn btn-ghost">{copied === 'link' ? <Check className="h-4 w-4 text-ok" /> : <Copy className="h-4 w-4" />} Copy link</button>
            <button onClick={share} className="btn btn-primary"><Share2 className="h-4 w-4" /> Share</button>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 border-t border-line pt-4">
          {[[Users, d.total, 'Joined'], [Crown, d.paid, 'Subscribed'], [CalendarPlus, d.monthsEarned, 'Months earned']].map(([Icon, n, l]) => (
            <div key={l} className="rounded-2xl bg-surface p-3 text-center"><Icon className="mx-auto mb-1 h-4 w-4 text-accent" /><div className="text-2xl font-extrabold">{n}</div><div className="text-xs text-muted">{l}</div></div>))}
        </div>
        {d.toNext > 0 && <p className="text-center text-sm text-muted">{d.toNext} more Elite subscriber{d.toNext > 1 ? 's' : ''} to your next reward.</p>}
      </section>
      <section className="card">
        <h3 className="mb-3 text-lg font-bold">Your referrals</h3>
        {d.referrals.length === 0 ? <p className="py-8 text-center text-sm text-muted">No referrals yet. Share your link to get started.</p> : (
          <div className="divide-y divide-line">{d.referrals.map((r, i) => (
            <div key={i} className="flex items-center justify-between py-3 text-sm"><div><div className="font-semibold">{r.name}</div><div className="text-xs text-muted">Joined {fmtDate(r.joinedAt)}</div></div>
              <span className={cx('pill', r.subscribed ? 'bg-ok/15 text-ok' : 'bg-line/60 text-muted')}>{r.subscribed ? 'Elite' : 'Free'}</span></div>))}</div>)}
      </section>
    </div>
  );
}
export default function ReferralsPage() { return <AppShell back title="Refer & earn Elite months"><Referrals /></AppShell>; }
