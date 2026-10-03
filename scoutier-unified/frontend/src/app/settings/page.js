'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { User, Lock, Trash2, Moon, CheckCircle2, AlertTriangle } from 'lucide-react';
import AppShell from '@/components/AppShell';
import ThemeToggle from '@/components/ThemeToggle';
import { useAuth, useUi } from '@/components/Providers';
import { Spinner } from '@/components/ui';
import { api, setToken } from '@/lib/api';

function Settings() {
  const router = useRouter();
  const { user, setUser, logout } = useAuth();
  const { toast } = useUi();
  const [name, setName] = useState(user.name);
  const [pw, setPw] = useState({ current: '', next: '' });
  const [del, setDel] = useState('');
  const [busy, setBusy] = useState('');

  const run = (key, fn) => async (e) => { e?.preventDefault(); setBusy(key); try { await fn(); } catch (err) { toast(err.message, 'error'); } finally { setBusy(''); } };
  const saveName = run('name', async () => { const r = await api('/me', { method: 'PATCH', body: { name } }); setUser(r.user); toast('Name updated'); });
  const savePw = run('pw', async () => { await api('/me/password', { method: 'POST', body: pw }); setPw({ current: '', next: '' }); toast('Password changed'); });
  const delAcc = run('del', async () => {
    if (!confirm('Delete your account and all data permanently?')) return;
    await api('/me', { method: 'DELETE', body: { password: del } });
    setToken(null); try { localStorage.clear(); } catch {} router.replace('/');
  });

  return (
    <div className="space-y-4 pb-4">
      <form onSubmit={saveName} className="card space-y-4">
        <div className="flex items-center gap-2.5 text-lg font-bold"><User className="h-5 w-5 text-accent" /> Profile</div>
        <div><label className="label">Name</label><input className="input" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><label className="label">Email</label><div className="input flex items-center justify-between opacity-80"><span className="truncate">{user.email}</span>
          {user.emailVerified ? <span className="flex items-center gap-1 text-xs text-ok"><CheckCircle2 className="h-3.5 w-3.5" />Verified</span> : <span className="flex items-center gap-1 text-xs text-warn"><AlertTriangle className="h-3.5 w-3.5" />Not verified</span>}</div></div>
        <button className="btn btn-primary" disabled={busy === 'name' || name.trim() === user.name}>{busy === 'name' && <Spinner />} Save</button>
      </form>
      <section className="card flex items-center justify-between"><div className="flex items-center gap-2.5 text-lg font-bold"><Moon className="h-5 w-5 text-accent" /> Appearance</div><ThemeToggle /></section>
      <form onSubmit={savePw} className="card space-y-4">
        <div className="flex items-center gap-2.5 text-lg font-bold"><Lock className="h-5 w-5 text-accent" /> Change password</div>
        <div><label className="label">Current password</label><input type="password" required autoComplete="current-password" className="input" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></div>
        <div><label className="label">New password</label><input type="password" required minLength={8} autoComplete="new-password" className="input" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></div>
        <button className="btn btn-primary" disabled={busy === 'pw'}>{busy === 'pw' && <Spinner />} Update password</button>
      </form>
      <button onClick={logout} className="btn btn-ghost w-full">Log out</button>
      <form onSubmit={delAcc} className="card space-y-3 border-bad/30">
        <div className="flex items-center gap-2.5 text-lg font-bold text-bad"><Trash2 className="h-5 w-5" /> Delete account</div>
        <p className="text-sm text-muted">Permanently deletes your account, campaigns, templates and upload history. This cannot be undone. Active Elite time is not refunded.</p>
        <input type="password" required className="input" placeholder="Confirm with your password" value={del} onChange={(e) => setDel(e.target.value)} />
        <button className="btn btn-danger" disabled={busy === 'del'}>{busy === 'del' && <Spinner />} Delete my account</button>
      </form>
    </div>
  );
}
export default function SettingsPage() { return <AppShell back title="Settings" subtitle="Account and preferences"><Settings /></AppShell>; }
