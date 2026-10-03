import Link from 'next/link';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';

export default function StaticPage({ title, updated, children }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface/80 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3"><Logo /><div className="flex items-center gap-2"><ThemeToggle /><Link href="/login/" className="btn btn-ghost px-4 py-2">Sign in</Link></div></div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
        {updated && <p className="mt-1 text-sm text-muted">Last updated {updated}</p>}
        <div className="mt-8 space-y-5 leading-relaxed text-muted [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-ink [&_a]:text-accent [&_a]:underline [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5 [&_b]:text-ink">{children}</div>
        <div className="mt-12 border-t border-line pt-6 text-sm text-muted"><Link href="/" className="hover:text-ink">← Home</Link></div>
      </main>
    </div>
  );
}
