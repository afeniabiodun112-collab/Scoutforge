'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react';
import AuthLayout from '@/components/AuthLayout';
import { useAuth } from '@/components/Providers';
import { Spinner } from '@/components/ui';
import { api } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const { user, login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (user) router.replace('/dashboard/'); }, [user, router]);

  async function submit(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const { token, user } = await api('/auth/login', { method: 'POST', body: form });
      login(token, user); router.replace('/dashboard/');
    } catch (err) { setError(err.message); setBusy(false); }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to continue your campaigns." footer={<>New to Scoutforge? <Link href="/signup/" className="font-semibold text-accent hover:underline">Create a free account</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        {error && <div className="rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-sm text-bad">{error}</div>}
        <div>
          <label className="label" htmlFor="email">Email</label>
          <div className="relative"><Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input id="email" type="email" required autoComplete="email" className="input pl-10" placeholder="you@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between"><label className="text-sm font-medium text-muted" htmlFor="password">Password</label>
            <Link href="/forgot-password/" className="text-sm text-accent hover:underline">Forgot password?</Link></div>
          <div className="relative"><Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input id="password" type={show ? 'text' : 'password'} required autoComplete="current-password" className="input px-10" placeholder="Your password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <button type="button" onClick={() => setShow(!show)} aria-label="Show password" className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>
        </div>
        <button className="btn btn-primary w-full py-3" disabled={busy}>{busy && <Spinner />} Sign in</button>
      </form>
    </AuthLayout>
  );
}
