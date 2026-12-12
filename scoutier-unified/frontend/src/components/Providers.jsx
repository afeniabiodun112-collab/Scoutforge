'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Crown, Lock, X, CheckCircle2, AlertTriangle, Download } from 'lucide-react';
import { api, getToken, setToken } from '@/lib/api';

const AuthCtx = createContext(null);
const UiCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);
export const useUi = () => useContext(UiCtx);

export default function Providers({ children }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState([]);
  const [upgrade, setUpgrade] = useState(null);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showInstall, setShowInstall] = useState(false);

  // ---- Auth ----
  // Retries through a sleeping/restarting backend (Render free tier) instead of
  // bouncing the person to /login the moment the first request fails.
  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); setLoading(false); return null; }
    for (let attempt = 0; attempt < 6; attempt++) {
      try {
        const { user } = await api('/me');
        setUser(user);
        setLoading(false);
        return user;
      } catch (e) {
        if (e.status === 401) { setToken(null); setUser(null); setLoading(false); return null; }
        await new Promise((r) => setTimeout(r, Math.min(1000 * 2 ** attempt, 8000)));
      }
    }
    setLoading(false);
    return null;
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    const out = () => { setToken(null); setUser(null); router.replace('/login/'); };
    window.addEventListener('sc:logout', out);
    return () => window.removeEventListener('sc:logout', out);
  }, [router]);

  // ---- Service worker ----
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  // ---- PWA install prompt (beforeinstallprompt) ----
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
      // Show banner after a short delay so it doesn't flash on load
      setTimeout(() => setShowInstall(true), 3000);
    };
    const onInstalled = () => { setInstallPrompt(null); setShowInstall(false); };
    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  // Refresh user stats in the background when the tab becomes visible again.
  // This does NOT, and cannot, stop the OS/browser from killing the page while
  // another app (e.g. Gmail) is in the foreground — Auto-Scout's own state lives
  // in a ref plus localStorage in the dashboard so it can be resumed after that.
  useEffect(() => {
    const handler = () => {
      if (document.visibilityState === 'visible') {
        // Silently refresh user stats in background WITHOUT triggering a page reload
        if (getToken()) {
          api('/me').then(({ user }) => setUser(user)).catch(() => {});
        }
      }
    };
    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  }, []);

  // ---- Prevent scroll restoration from causing layout shifts ----
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  }, []);

  const login = (token, u) => { setToken(token); setUser(u); setLoading(false); };
  const logout = () => { setToken(null); setUser(null); router.replace('/login/'); };

  const toast = useCallback((message, type = 'ok') => {
    const id = Math.random();
    setToasts((t) => [...t.slice(-2), { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);
  const promptUpgrade = useCallback((feature) => setUpgrade({ feature }), []);

  async function installApp() {
    if (!installPrompt) return;
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') { setInstallPrompt(null); setShowInstall(false); }
  }

  return (
    <AuthCtx.Provider value={{ user, setUser, loading, refresh, login, logout }}>
      <UiCtx.Provider value={{ toast, promptUpgrade }}>
        {children}

        {/* PWA install banner */}
        {showInstall && installPrompt && (
          <div className="fixed bottom-20 inset-x-4 z-[95] animate-fade-up">
            <div className="flex items-center gap-3 rounded-2xl border border-accent/30 bg-card px-4 py-3 shadow-2xl">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15">
                <Download className="h-5 w-5 text-accent" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold">Install Scoutforge</div>
                <div className="text-xs text-muted">Add to home screen for the best experience</div>
              </div>
              <button onClick={installApp} className="btn btn-primary shrink-0 px-3 py-2 text-xs">Install</button>
              <button onClick={() => setShowInstall(false)} aria-label="Dismiss" className="text-muted"><X className="h-4 w-4" /></button>
            </div>
          </div>
        )}

        {/* Toasts */}
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4">
          {toasts.map((t) => (
            <div key={t.id} className="pointer-events-auto flex max-w-sm animate-fade-up items-center gap-2 rounded-xl border border-line bg-card px-4 py-3 text-sm shadow-xl">
              {t.type === 'error' ? <AlertTriangle className="h-4 w-4 shrink-0 text-bad" /> : <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" />}
              <span>{t.message}</span>
            </div>
          ))}
        </div>

        {/* Elite upgrade modal */}
        {upgrade && (
          <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/60 p-4 sm:items-center" onClick={() => setUpgrade(null)}>
            <div className="w-full max-w-sm animate-fade-up rounded-2xl border border-line bg-card p-6 text-center" onClick={(e) => e.stopPropagation()}>
              <button className="float-right text-muted" onClick={() => setUpgrade(null)} aria-label="Close"><X className="h-5 w-5" /></button>
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent/15"><Lock className="h-6 w-6 text-accent" /></div>
              <h3 className="text-lg font-bold">Elite feature</h3>
              <p className="mt-1 text-sm text-muted">{upgrade.feature ? `${upgrade.feature} is` : 'This is'} available on the Elite plan.</p>
              <button className="btn btn-primary mt-5 w-full" onClick={() => { setUpgrade(null); router.push('/billing/'); }}>
                <Crown className="h-4 w-4" /> Upgrade to Elite
              </button>
              <button className="mt-3 text-sm text-muted hover:text-ink" onClick={() => setUpgrade(null)}>Not now</button>
            </div>
          </div>
        )}
      </UiCtx.Provider>
    </AuthCtx.Provider>
  );
}
