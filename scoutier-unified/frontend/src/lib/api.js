// When served from Express (same origin), BASE is empty so all /api/* calls are relative.
// For local frontend dev pointing at a separate API server, set NEXT_PUBLIC_API_URL.
const BASE = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

export const getToken = () => { try { return localStorage.getItem('sc_token'); } catch { return null; } };
export const setToken = (t) => { try { t ? localStorage.setItem('sc_token', t) : localStorage.removeItem('sc_token'); } catch {} };

export async function api(path, { method = 'GET', body } = {}) {
  const token = getToken();
  let res;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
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
