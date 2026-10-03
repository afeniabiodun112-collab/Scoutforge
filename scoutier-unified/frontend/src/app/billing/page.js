'use client';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { Crown, BarChart3, History, CheckCircle2, Clock } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useAuth, useUi } from '@/components/Providers';
import { Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { cx, fmtDate, naira } from '@/lib/utils';

function Billing() {
  const params = useSearchParams();
  const router = useRouter();
  const { user, setUser } = useAuth();
  const { toast } = useUi();
  const [data, setData] = useState(null);
  const [interval, setIntervalV] = useState('yearly');
  const [busy, setBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const ran = useRef(false);

  const load = useCallback(() => api('/billing').then((d) => { setData(d); setUser(d.user); }).catch((e) => toast(e.message, 'error')), [setUser, toast]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const ref = params.get('reference') || params.get('trxref');
    if (!ref || ran.current) return; ran.current = true; setVerifying(true);
    api('/billing/verify', { method: 'POST', body: { reference: ref } })
      .then((r) => { if (r.status === 'success') { toast('Payment confirmed. Elite is active!'); setUser(r.user); load(); } else toast('Payment not completed yet', 'error'); })
      .catch((e) => toast(e.message, 'error'))
      .finally(() => { setVerifying(false); router.replace('/billing/'); });
  }, [params, router, setUser, toast, load]);

  async function pay() {
    setBusy(true);
    try { const r = await api('/billing/initialize', { method: 'POST', body: { interval } }); window.location.href = r.url; }
    catch (e) { toast(e.message, 'error'); setBusy(false); }
  }

  const p = user.plan; const u = user.usage;
  const status = p.isElite ? { label: 'ACTIVE', cls: 'bg-ok/15 text-ok' } : p.tier === 'trial' ? { label: 'TRIAL', cls: 'bg-warn/15 text-warn' } : { label: 'EXPIRED', cls: 'bg-bad/15 text-bad' };
  const name = p.isElite ? 'Elite' : 'Free Trial';
  const prices = data?.prices;

  return (
    <div className="space-y-4 pb-4">
      {verifying && <div className="card flex items-center gap-3 text-sm"><Spinner className="h-5 w-5 text-accent" /> Confirming your payment…</div>}
      <section className="card">
        <div className="mb-4 flex items-center gap-2.5 text-xl font-bold"><Crown className="h-5 w-5 text-accent" /> Current Plan</div>
        <div className="flex items-center gap-3"><span className="text-3xl font-extrabold">{name}</span><span className={cx('pill', status.cls)}>{status.label}</span></div>
        <p className={cx('mt-2 flex items-center gap-2 text-sm', p.isElite ? 'text-ok' : p.tier === 'trial' ? 'text-warn' : 'text-bad')}>
          <Clock className="h-4 w-4" />
          {p.isElite ? `${p.eliteDaysLeft} days left · renews manually on ${fmtDate(p.eliteEndsAt)}` : p.tier === 'trial' ? `${p.trialDaysLeft} day${p.trialDaysLeft === 1 ? '' : 's'} left in trial` : 'Your trial has ended. Upgrade to get full limits and Elite tools.'}
        </p>
        {!p.isElite && <a href="#plans" className="btn btn-primary mt-4 w-full py-3"><Crown className="h-4 w-4" /> Upgrade to Elite</a>}
      </section>

      <section className="card">
        <div className="mb-4 flex items-center gap-2.5 text-xl font-bold"><BarChart3 className="h-5 w-5 text-accent" /> Usage Statistics</div>
        <div className="grid grid-cols-3 gap-3">
          {[[u.emailsToday, 'Emails Today'], [u.isUnlimited ? '∞' : u.dailyLimit, 'Daily Limit'], [u.daysActive, 'Days Active']].map(([n, l]) => (
            <div key={l} className="rounded-2xl bg-surface p-3 text-center"><div className="text-3xl font-extrabold">{n}</div><div className="mt-1 text-sm text-muted">{l}</div></div>))}
        </div>
      </section>

      <section id="plans" className="card scroll-mt-24">
        <h2 className="text-2xl font-bold">Choose Your Plan</h2>
        <p className="mt-1 text-muted">Unlock Elite. Best value on yearly.</p>
        <div className="mt-4 inline-flex rounded-xl border border-line p-1">
          {['yearly', 'monthly'].map((k) => <button key={k} onClick={() => setIntervalV(k)} className={cx('rounded-lg px-4 py-1.5 text-sm font-semibold capitalize', interval === k ? 'bg-accent text-on-accent' : 'text-muted')}>{k}</button>)}
        </div>
        <div className="mt-4 rounded-2xl border border-accent/40 bg-accent/5 p-5">
          <div className="text-4xl font-extrabold">{prices ? naira(prices[interval]) : '…'}<span className="text-lg font-medium text-muted">/{interval === 'yearly' ? 'year' : 'month'}</span></div>
          {interval === 'yearly' && <span className="pill mt-3 bg-accent/15 text-accent">Best value</span>}
          <ul className="mt-4 space-y-2 text-sm text-muted">
            {['Higher daily limit', 'AI writing tools and subject analysis', 'URL scouting and Smart File Upload', 'Share lists with other Elite members', 'Save campaigns, preview and test email'].map((f) => <li key={f} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-accent" />{f}</li>)}
          </ul>
          <button onClick={pay} disabled={busy || !prices || (data && !data.checkoutEnabled)} className="btn btn-primary mt-5 w-full py-3.5 text-base">
            {busy && <Spinner />}{p.isElite ? 'Extend' : 'Go'} {interval === 'yearly' ? 'Yearly' : 'Monthly'}{prices ? ` — ${naira(prices[interval])}` : ''}
          </button>
          {data && !data.checkoutEnabled && <p className="mt-2 text-center text-xs text-warn">Online payment is not switched on yet. <Link href="/contact/" className="underline">Contact us</Link> to upgrade.</p>}
        </div>
        <p className="mt-3 text-center text-sm text-muted">Payments are processed securely by Paystack. Extending adds time to your current plan.</p>
      </section>

      <section className="card">
        <div className="mb-4 flex items-center gap-2.5 text-xl font-bold"><History className="h-5 w-5 text-accent" /> Payment History</div>
        {!data ? <div className="flex justify-center py-8"><Spinner className="h-6 w-6 text-muted" /></div>
          : data.payments.length === 0 ? <p className="py-6 text-center text-sm text-muted">No payments yet</p>
          : <div className="divide-y divide-line">{data.payments.map((x) => (
            <div key={x.id} className="flex items-center justify-between py-3 text-sm"><div><div className="font-semibold capitalize">Elite {x.interval}</div><div className="text-xs text-muted">{fmtDate(x.paidAt)}</div></div><div className="font-semibold">{naira(x.amount)}</div></div>))}</div>}
      </section>
      <p className="text-center text-sm text-muted">Having issues with billing? <Link href="/contact/" className="font-semibold text-accent">Contact Support</Link></p>
    </div>
  );
}
export default function BillingPage() {
  return <AppShell back title="Billing & Subscription" subtitle="Manage your plan and payment history"><Suspense fallback={null}><Billing /></Suspense></AppShell>;
}
