import Link from 'next/link';
import Logo from '@/components/Logo';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 text-center">
      <Logo className="mb-8" />
      <div className="text-8xl font-extrabold text-accent">404</div>
      <h1 className="mt-4 text-2xl font-bold">Page not found</h1>
      <p className="mt-2 text-muted">The page you are looking for does not exist.</p>
      <div className="mt-8 flex gap-3">
        <Link href="/" className="btn btn-ghost px-6 py-2.5">Home</Link>
        <Link href="/dashboard/" className="btn btn-primary px-6 py-2.5">Dashboard</Link>
      </div>
    </div>
  );
}
