import Link from 'next/link';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';
import { Check } from 'lucide-react';

const points = ['Personalise every email with {name} and {website}', 'Send from your own email app, so you stay in control', 'Auto-Scout works through your list while you do other things', 'Priced in Naira, with a free trial and no card needed'];

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="glow relative hidden flex-col justify-between overflow-hidden border-r border-line bg-surface p-12 lg:flex">
        <Logo />
        <div className="max-w-md">
          <h2 className="text-4xl font-extrabold leading-tight tracking-tight">Reach more people.<br /><span className="text-accent">Sound like you wrote each one.</span></h2>
          <ul className="mt-8 space-y-4">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-3 text-muted">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent"><Check className="h-3 w-3" /></span>{p}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-muted">Your data stays private and encrypted.</p>
      </aside>
      <main className="relative flex items-center justify-center px-5 py-10">
        <div className="absolute right-4 top-4"><ThemeToggle /></div>
        <div className="w-full max-w-md animate-fade-up">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
          <p className="mt-2 text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
          <div className="mt-8 text-center text-xs text-muted"><Link href="/" className="hover:text-ink">← Back to home</Link></div>
        </div>
      </main>
    </div>
  );
}
