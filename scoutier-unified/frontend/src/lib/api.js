// When served from Express (same origin), BASE is empty so all /api/* calls are relative.
// For local frontend dev pointing at a separate API server, set NEXT_PUBLIC_API_URL.
const BASE = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

export const getToken = () => { try { return localStorage.getItem('sc_token'); } catch { return null; } };
export const setToken = (t) => { try { t ? localStorage.setItem('sc_token', t) : localStorage.removeItem('sc_token'); } catch {} };

// Render's free tier spins down an idle service; the first request after a sleep can
// take 20-50s to answer (or bounce through a 502/503/504 while the dyno boots). GETs are
// safe to retry automatically; writes default to no retry so we never double-submit.
export async function api(path, { method = 'GET', body, timeout = 25000, retries } = {}) {
  const token = getToken();
  const max = retries ?? (method === 'GET' ? 4 : 0);
  let res;
  for (let attempt = 0; ; attempt++) {
    try {
      res = await fetch(`${BASE}/api${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeout),
      });
      if (res.status < 502 || res.status > 504) break;
    } catch {
      /* network error or timeout: fall through to the retry/backoff below */
    }
    if (attempt >= max) break;
    await new Promise((r) => setTimeout(r, Math.min(1500 * 2 ** attempt, 10000)));
  }
  if (!res) {
    const e = new Error('Cannot reach the server. Check your connection and try again.');
    e.network = true;
    throw e;
  }
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok) {
    const e = new Error(data.error || 'Request failed');
    e.status = res.status; e.code = data.code;
    if (res.status === 401 && token && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('sc:logout'));
    }
    throw e;
  }
  return data;
}
