'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Crown, Lock, X, CheckCircle2, AlertTriangle } from 'lucide-react';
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

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); setLoading(false); return null; }
    try { const { user } = await api('/me'); setUser(user); return user; }
    catch (e) { if (e.status === 401) { setToken(null); setUser(null); } return null; }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    const out = () => { setToken(null); setUser(null); router.replace('/login/'); };
    window.addEventListener('sc:logout', out);
    return () => window.removeEventListener('sc:logout', out);
  }, [router]);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);

  const login = (token, u) => { setToken(token); setUser(u); setLoading(false); };
  const logout = () => { setToken(null); setUser(null); router.replace('/login/'); };

  const toast = useCallback((message, type = 'ok') => {
    const id = Math.random();
    setToasts((t) => [...t.slice(-2), { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);
  const promptUpgrade = useCallback((feature) => setUpgrade({ feature }), []);

  return (
    <AuthCtx.Provider value={{ user, setUser, loading, refresh, login, logout }}>
      <UiCtx.Provider value={{ toast, promptUpgrade }}>
        {children}
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4">
          {toasts.map((t) => (
            <div key={t.id} className="pointer-events-auto flex max-w-sm animate-fade-up items-center gap-2 rounded-xl border border-line bg-card px-4 py-3 text-sm shadow-xl">
              {t.type === 'error' ? <AlertTriangle className="h-4 w-4 shrink-0 text-bad" /> : <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" />}
              <span>{t.message}</span>
            </div>
          ))}
        </div>
        {upgrade && (
          <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/60 p-4 sm:items-center" onClick={() => setUpgrade(null)}>
            <div className="w-full max-w-sm animate-fade-up rounded-2xl border border-line bg-card p-6 text-center" onClick={(e) => e.stopPropagation()}>
              <button className="float-right text-muted" onClick={() => setUpgrade(null)} aria-label="Close"><X className="h-5 w-5" /></button>
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent/15"><Lock className="h-6 w-6 text-accent" /></div>
              <h3 className="text-lg font-bold">Elite feature</h3>
              <p className="mt-1 text-sm text-muted">{upgrade.feature ? `${upgrade.feature} is` : 'This is'} available on the Elite plan.</p>
              <button className="btn btn-primary mt-5 w-full" onClick={() => { setUpgrade(null); router.push('/billing/'); }}><Crown className="h-4 w-4" /> Upgrade to Elite</button>
              <button className="mt-3 text-sm text-muted hover:text-ink" onClick={() => setUpgrade(null)}>Not now</button>
            </div>
          </div>
        )}
      </UiCtx.Provider>
    </AuthCtx.Provider>
  );
}
