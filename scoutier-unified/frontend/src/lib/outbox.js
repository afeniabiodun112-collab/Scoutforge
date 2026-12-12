// A tiny durable write-behind queue for "mark sent/pending" calls.
//
// Why this exists: Auto-Scout's UI must never wait on, or be undone by, the network —
// opening the next email has to feel instant and the status shown has to stick even if
// the request to the server hasn't gone out yet. A plain in-memory retry (or even a
// localStorage write queued "for later") can be lost if the tab is killed outright,
// which is exactly what happens on many Android phones the moment you background the
// page to open Gmail. IndexedDB transactions are atomic and committed to disk, so a
// write queued here survives that kill and gets flushed on the next load.
const DB_NAME = 'scoutforge-outbox';
const STORE = 'marks';

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB unavailable')); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'email' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    const result = fn(store);
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// Queue (or overwrite) the latest desired status for an email. A later call for the
// same address replaces the earlier one instead of piling up duplicate requests.
export async function queueMark(email, status, index) {
  try {
    await withStore('readwrite', (store) => store.put({ email, status, index, ts: Date.now() }));
  } catch {
    // IndexedDB unavailable (private browsing, very old Safari, quota exhausted, …).
    // There's nothing durable to fall back to here; the caller's own immediate network
    // attempt is the only copy of this write in that case.
  }
}

export async function clearMark(email) {
  try { await withStore('readwrite', (store) => store.delete(email)); } catch {}
}

export async function allMarks() {
  try {
    return await withStore('readonly', (store) => new Promise((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    }));
  } catch { return []; }
}

// Drains the queue against the real API. Call this on load, whenever the browser
// reports it's back online, and periodically in the background. `send` is injected so
// this module has no dependency on lib/api.js's auth/retry logic.
export async function flushOutbox(send) {
  const pending = await allMarks();
  for (const m of pending) {
    try {
      await send(m);
      await clearMark(m.email);
    } catch {
      // Leave it queued. The next flush — next online event, next interval tick, next
      // page load — will retry it; a single failed attempt must never drop the write.
    }
  }
}
