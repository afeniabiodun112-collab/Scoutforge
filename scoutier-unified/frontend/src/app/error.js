'use client';
import { useEffect } from 'react';
import Logo from '@/components/Logo';

export default function ErrorPage({ error, reset }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 text-center">
      <Logo className="mb-8" />
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="mt-2 text-muted">{error?.message || 'An unexpected error occurred.'}</p>
      <button onClick={reset} className="btn btn-primary mt-8 px-6 py-2.5">Try again</button>
    </div>
  );
}
