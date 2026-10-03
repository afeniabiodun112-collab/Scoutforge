'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Mail, MailCheck } from 'lucide-react';
import AuthLayout from '@/components/AuthLayout';
import { Spinner } from '@/components/ui';
import { api } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try { await api('/auth/forgot-password', { method: 'POST', body: { email } }); setSent(true); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <AuthLayout title="Forgot your password?" subtitle="Enter your email and we will send you a reset link." footer={<Link href="/login/" className="font-semibold text-accent hover:underline">← Back to sign in</Link>}>
      {sent ? (
        <div className="card text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent/15"><MailCheck className="h-7 w-7 text-accent" /></div>
          <p className="text-sm text-muted">If an account exists for <b className="text-ink">{email}</b>, a reset link is on its way. It expires in 1 hour. Check your spam folder too.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-sm text-bad">{error}</div>}
          <div><label className="label" htmlFor="email">Email</label>
            <div className="relative"><Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input id="email" type="email" required className="input pl-10" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></div></div>
          <button className="btn btn-primary w-full py-3" disabled={busy}>{busy && <Spinner />} Send reset link</button>
        </form>
      )}
    </AuthLayout>
  );
}
