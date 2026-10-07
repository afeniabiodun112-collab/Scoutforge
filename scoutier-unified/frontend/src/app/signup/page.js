'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Mail, Lock, User, Eye, EyeOff, MailCheck, Gift } from 'lucide-react';
import AuthLayout from '@/components/AuthLayout';
import { useAuth } from '@/components/Providers';
import { Spinner } from '@/components/ui';
import { api } from '@/lib/api';

function strength(p) {
  let s = 0;
  if (p.length >= 8) s++; if (p.length >= 12) s++; if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++; if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return s;
}

function SignupForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, login } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [ref, setRef] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => { const r = params.get('ref'); if (r) { setRef(r.toUpperCase()); try { localStorage.setItem('sc_ref', r.toUpperCase()); } catch {} } else { try { setRef(localStorage.getItem('sc_ref') || ''); } catch {} } }, [params]);
  useEffect(() => { if (user && !done) router.replace('/dashboard/'); }, [user, done, router]);

  async function submit(e) {
    e.preventDefault(); setError('');
    if (form.password.length < 8) return setError('Password must be at least 8 characters');
    setBusy(true);
    try {
      const { token, user } = await api('/auth/signup', { method: 'POST', body: { ...form, ref } });
      setDone(true); login(token, user);
    } catch (err) { setError(err.message); setBusy(false); }
  }

  if (done) {
    return (
      <AuthLayout title="Check your inbox" subtitle={`We sent a confirmation link to ${form.email}.`}>
        <div className="card text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent/15"><MailCheck className="h-7 w-7 text-accent" /></div>
          <p className="text-sm text-muted">Confirm your email to secure your account. You can start using Scoutforge right away. Your free trial has begun.</p>
          <button onClick={() => router.replace('/dashboard/')} className="btn btn-primary mt-5 w-full">Go to dashboard</button>
        </div>
      </AuthLayout>
    );
  }

  const s = strength(form.password);
  return (
    <AuthLayout title="Create your account" subtitle="Start your free trial. No card needed." footer={<>Already have an account? <Link href="/login/" className="font-semibold text-accent hover:underline">Sign in</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        {error && <div className="rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-sm text-bad">{error}</div>}
        {ref && <div className="flex items-center gap-2 rounded-xl border border-accent/30 bg-accent/10 px-4 py-2.5 text-sm text-accent"><Gift className="h-4 w-4" /> Referred with code {ref}</div>}
        <div><label className="label" htmlFor="name">Full name</label>
          <div className="relative"><User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input id="name" required minLength={2} autoComplete="name" className="input pl-10" placeholder="Ada Okafor" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div></div>
        <div><label className="label" htmlFor="email">Email</label>
          <div className="relative"><Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input id="email" type="email" required autoComplete="email" className="input pl-10" placeholder="you@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div></div>
        <div><label className="label" htmlFor="password">Password</label>
          <div className="relative"><Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input id="password" type={show ? 'text' : 'password'} required minLength={8} autoComplete="new-password" className="input px-10" placeholder="At least 8 characters" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <button type="button" onClick={() => setShow(!show)} aria-label="Show password" className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>
          <div className="mt-2 flex gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full ${i < s ? (s <= 1 ? 'bg-bad' : s <= 2 ? 'bg-warn' : 'bg-ok') : 'bg-line'}`} />)}</div></div>
        <button className="btn btn-primary w-full py-3" disabled={busy}>{busy && <Spinner />} Create account</button>
        <p className="text-center text-xs text-muted">By signing up you agree to our <Link href="/terms/" className="underline">Terms</Link> and <Link href="/privacy/" className="underline">Privacy Policy</Link>.</p>
      </form>
    </AuthLayout>
  );
}

export default function SignupPage() { return <Suspense fallback={null}><SignupForm /></Suspense>; }
