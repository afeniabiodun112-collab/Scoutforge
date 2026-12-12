'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, ChevronUp, CreditCard, Gift, History, LogOut, MessageSquareWarning, RefreshCw, Settings, Share2, Loader2, MailWarning } from 'lucide-react';
import { useAuth, useUi } from './Providers';
import ThemeToggle from './ThemeToggle';
import Footer from './Footer';
import { api, getToken } from '@/lib/api';
import { cx, fmtDate } from '@/lib/utils';

export function PlanBadge({ user }) {
  const p = user.plan;
  if (p.isElite) return <span className="pill bg-accent/15 text-accent">Elite</span>;
  if (p.tier === 'trial') return <span className="pill bg-surface text-muted">Free trial · {p.trialDaysLeft}d left</span>;
  return <span className="pill bg-bad/15 text-bad">Trial expired</span>;
}

function Bell_() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ notifications: [], unread: 0 });
  const ref = useRef(null);
  const load = useCallback(() => api('/notifications').then(setData).catch(() => {}), []);
  useEffect(() => {
    load();
    // Don't keep polling every 60s while the tab is in the background; pick back
    // up (and refresh immediately) once it becomes visible again.
    const t = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 60000);
    const onVisible = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVisible); };
  }, [load]);
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h);
  }, []);
  const toggle = () => {
    const next = !open; setOpen(next);
    if (next && data.unread) api('/notifications/read', { method: 'POST' }).then(() => setData((d) => ({ ...d, unread: 0 }))).catch(() => {});
  };
  return (
    <div className="relative" ref={ref}>
      <button onClick={toggle} aria-label="Notifications" className="relative rounded-full p-2 hover:bg-surface">
        <Bell className="h-5 w-5" />
        {data.unread > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-surface" />}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-72 animate-fade-up overflow-hidden rounded-2xl border border-line bg-card shadow-2xl">
          <div className="border-b border-line px-4 py-3 text-sm font-semibold">Notifications</div>
          <div className="scroll-thin max-h-72 overflow-y-auto">
            {data.notifications.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted">Nothing yet</p>}
            {data.notifications.map((n) => (
              <div key={n._id} className={cx('border-b border-line/60 px-4 py-3 last:border-0', !n.read && 'bg-accent/5')}>
                <div className="text-sm font-medium">{n.title}</div>
                <div className="text-xs text-muted">{n.body}</div>
                <div className="mt-1 text-[10px] text-muted/70">{fmtDate(n.createdAt)}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function AvatarMenu({ user, logout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h);
  }, []);
  const item = 'flex items-center gap-3 px-4 py-3 text-sm hover:bg-surface';
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} aria-label="Account menu" className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-base font-bold text-on-accent">
        {user.name.charAt(0).toUpperCase()}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-64 animate-fade-up overflow-hidden rounded-2xl border border-line bg-card shadow-2xl" onClick={() => setOpen(false)}>
          <div className="border-b border-line px-4 py-3">
            <div className="truncate font-semibold">{user.name}</div>
            <div className="truncate text-xs text-muted">{user.email}</div>
          </div>
          <Link href="/upload-history/" className={item}><History className="h-4 w-4" /> Upload History</Link>
          <Link href="/share/" className={item}><Share2 className="h-4 w-4" /> Share Lists</Link>
          <Link href="/feedback/" className={item}><MessageSquareWarning className="h-4 w-4" /> Feedback</Link>
          <Link href="/referrals/" className={item}><Gift className="h-4 w-4" /> Referrals</Link>
          <Link href="/settings/" className={item}><Settings className="h-4 w-4" /> Settings</Link>
          <Link href="/billing/" className={item}><CreditCard className="h-4 w-4" /> Billing</Link>
          <button onClick={logout} className={cx(item, 'w-full border-t border-line text-bad')}><LogOut className="h-4 w-4" /> Log Out</button>
        </div>
      )}
    </div>
  );
}

export default function AppShell({ children, back, title, subtitle, searchSlot, narrow = true }) {
  const router = useRouter();
  const { user, loading, refresh, logout } = useAuth();
  const { toast } = useUi();
  const [refreshing, setRefreshing] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const [resending, setResending] = useState(false);
  const pull = useRef({ y: 0, active: false });

  // Only bounce to /login when there is truly no token. Right after a restart,
  // `user` is briefly null while refresh() is still retrying against a server
  // that is waking up — redirecting then would throw away a signed-in session.
  useEffect(() => { if (!loading && !user && !getToken()) router.replace('/login/'); }, [loading, user, router]);
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 400);
    window.addEventListener('scroll', onScroll, { passive: true }); return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const doRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    window.dispatchEvent(new Event('sc:refresh'));
    setTimeout(() => setRefreshing(false), 500);
  }, [refresh]);

  // pull-to-refresh (touch devices)
  useEffect(() => {
    const start = (e) => { pull.current = { y: e.touches[0].clientY, active: window.scrollY <= 0 }; };
    const end = (e) => {
      const dy = (e.changedTouches[0]?.clientY || 0) - pull.current.y;
      if (pull.current.active && dy > 110) doRefresh();
      pull.current.active = false;
    };
    window.addEventListener('touchstart', start, { passive: true });
    window.addEventListener('touchend', end, { passive: true });
    return () => { window.removeEventListener('touchstart', start); window.removeEventListener('touchend', end); };
  }, [doRefresh]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
        {!loading && getToken() && (
          <button className="btn btn-ghost" onClick={refresh}>Server is waking up. Tap to retry</button>
        )}
      </div>
    );
  }

  const resend = async () => {
    setResending(true);
    try { await api('/auth/resend-verification', { method: 'POST' }); toast('Verification email sent'); }
    catch (e) { toast(e.message, 'error'); } finally { setResending(false); }
  };

  return (
    <div className="min-h-screen">
      <header className="sticky z-40 border-b border-line bg-surface/95 backdrop-blur" style={{ top: "var(--safe-top, 0px)" }}>
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          {back ? (
            <div className="min-w-0">
              <div className="truncate text-lg font-bold leading-tight">{title}</div>
              {subtitle && <div className="truncate text-xs text-muted">{subtitle}</div>}
            </div>
          ) : (
            <div className="min-w-0">
              <div className="truncate text-lg font-bold leading-tight">Welcome, {user.name.split(' ')[0].toLowerCase()}!</div>
              <PlanBadge user={user} />
            </div>
          )}
          <div className="flex items-center gap-1">
            <button onClick={doRefresh} aria-label="Refresh" className="hidden rounded-full p-2 text-muted hover:bg-card sm:block"><RefreshCw className={cx('h-5 w-5', refreshing && 'animate-spin')} /></button>
            <Bell_ />
            <ThemeToggle />
            <AvatarMenu user={user} logout={logout} />
          </div>
        </div>
        {searchSlot && <div className="mx-auto max-w-2xl px-4 pb-3">{searchSlot}</div>}
      </header>

      {refreshing && (
        <div className="fixed left-1/2 top-20 z-50 flex -translate-x-1/2 animate-fade-up items-center gap-2 rounded-full border border-line bg-card px-4 py-2 text-sm shadow-xl">
          <Loader2 className="h-4 w-4 animate-spin text-accent" /> Refreshing…
        </div>
      )}

      <main className={cx('mx-auto px-4 pt-5', narrow ? 'max-w-2xl' : 'max-w-4xl')}>
        {back && (
          <Link href="/dashboard/" className="mb-4 inline-flex items-center gap-2 text-sm text-muted hover:text-ink">← Back to dashboard</Link>
        )}
        {!user.emailVerified && (
          <div className="mb-4 flex items-start gap-3 rounded-2xl border border-warn/30 bg-warn/10 p-4 text-sm">
            <MailWarning className="mt-0.5 h-5 w-5 shrink-0 text-warn" />
            <div className="flex-1">
              <div className="font-semibold text-warn">Confirm your email</div>
              <div className="text-muted">We sent a link to {user.email}. Check your inbox and spam folder.</div>
              <button onClick={resend} disabled={resending} className="mt-1.5 font-semibold text-accent hover:underline disabled:opacity-50">{resending ? 'Sending…' : 'Resend email'}</button>
            </div>
          </div>
        )}
        {children}
      </main>
      <Footer />
      {showTop && (
        <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Back to top" className="fixed bottom-5 left-5 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-on-accent shadow-xl">
          <ChevronUp className="h-6 w-6" />
        </button>
      )}
    </div>
  );
}
