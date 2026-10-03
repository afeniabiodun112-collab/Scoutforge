'use client';
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, CheckCircle2 } from 'lucide-react';
import AuthLayout from '@/components/AuthLayout';
import { Spinner } from '@/components/ui';
import { api } from '@/lib/api';

function Form() {
  const router = useRouter();
  const token = useSearchParams().get('token') || '';
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault(); setError('');
    if (pw.length < 8) return setError('Password must be at least 8 characters');
    if (pw !== pw2) return setError('Passwords do not match');
    setBusy(true);
    try { await api('/auth/reset-password', { method: 'POST', body: { token, password: pw } }); setDone(true); setTimeout(() => router.replace('/login/'), 2500); }
    catch (err) { setError(err.message); setBusy(false); }
  }

  if (!token) return <AuthLayout title="Invalid link" subtitle="This reset link is missing its token."><Link href="/forgot-password/" className="btn btn-primary w-full">Request a new link</Link></AuthLayout>;
  return (
    <AuthLayout title="Choose a new password" subtitle="Pick something you have not used before.">
      {done ? (
        <div className="card text-center"><CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-ok" /><p className="text-sm text-muted">Password updated. Taking you to sign in…</p></div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-sm text-bad">{error}</div>}
          <div><label className="label">New password</label>
            <div className="relative"><Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><input type="password" required minLength={8} className="input pl-10" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></div></div>
          <div><label className="label">Confirm password</label>
            <div className="relative"><Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><input type="password" required minLength={8} className="input pl-10" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></div></div>
          <button className="btn btn-primary w-full py-3" disabled={busy}>{busy && <Spinner />} Update password</button>
        </form>
      )}
    </AuthLayout>
  );
}
export default function ResetPasswordPage() { return <Suspense fallback={null}><Form /></Suspense>; }
