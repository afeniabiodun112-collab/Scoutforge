import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';

export default function Footer() {
  const a = 'text-muted hover:text-ink';
  return (
    <footer className="mt-10 border-t border-line bg-surface/50 px-4 py-8 text-center text-sm">
      <div className="mx-auto flex max-w-xl flex-wrap items-center justify-center gap-x-5 gap-y-2">
        <Link href="/faq/" className={a}>FAQ</Link>
        <Link href="/billing/" className={a}>Billing</Link>
        <Link href="/email-tools/" className={a}>Email tools</Link>
        <Link href="/contact/" className={a}>Contact</Link>
      </div>
      <div className="mx-auto mt-3 flex max-w-xl flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs">
        <Link href="/privacy/" className={a}>Privacy Policy</Link>
        <Link href="/terms/" className={a}>Terms of Service</Link>
        <Link href="/refund/" className={a}>Refund Policy</Link>
      </div>
      <div className="mx-auto mt-5 inline-flex items-center gap-2 rounded-full border border-ok/30 bg-ok/10 px-4 py-2 text-xs font-medium text-ok">
        <ShieldCheck className="h-4 w-4" /> Your data stays private and encrypted
      </div>
      <p className="mt-4 text-xs text-muted">&copy; {new Date().getFullYear()} Scoutforge</p>
    </footer>
  );
}
