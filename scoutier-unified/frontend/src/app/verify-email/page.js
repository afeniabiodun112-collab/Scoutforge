'use client';
import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import AuthLayout from '@/components/AuthLayout';
import { useAuth } from '@/components/Providers';
import { api } from '@/lib/api';

function Verify() {
  const token = useSearchParams().get('token') || '';
  const { refresh } = useAuth();
  const [state, setState] = useState('loading');
  const [msg, setMsg] = useState('');
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return; ran.current = true;
    if (!token) { setState('error'); setMsg('This link is missing its token.'); return; }
    api('/auth/verify-email', { method: 'POST', body: { token } }).then(() => { setState('ok'); refresh(); }).catch((e) => { setState('error'); setMsg(e.message); });
  }, [token, refresh]);

  return (
    <AuthLayout title={state === 'ok' ? 'Email confirmed' : state === 'error' ? 'Could not confirm' : 'Confirming…'} subtitle="">
      <div className="card text-center">
        {state === 'loading' && <Loader2 className="mx-auto h-10 w-10 animate-spin text-accent" />}
        {state === 'ok' && <><CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-ok" /><p className="text-sm text-muted">Thanks. Your email address is confirmed.</p></>}
        {state === 'error' && <><XCircle className="mx-auto mb-3 h-10 w-10 text-bad" /><p className="text-sm text-muted">{msg}</p><p className="mt-1 text-xs text-muted">Sign in and use “Resend email” from your dashboard to get a new link.</p></>}
        <Link href="/dashboard/" className="btn btn-primary mt-5 w-full">Continue to dashboard</Link>
      </div>
    </AuthLayout>
  );
}
export default function VerifyEmailPage() { return <Suspense fallback={null}><Verify /></Suspense>; }
