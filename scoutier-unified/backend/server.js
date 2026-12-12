const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const mongoose = require('mongoose');
const cfg = require('./src/config');

const app = express();
app.set('trust proxy', 1);
// Bumped on each deploy so /health reports which build is actually live.
const BUILD_REV = '2026-12-05-dedupe-panel';

// Looser helmet for serving HTML
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
}));

// CORS only matters for the API (browser makes fetch to same origin in prod, but keep it for dev)
app.use('/api', cors({
  origin(origin, cb) {
    if (!origin || cfg.corsOrigins.includes(origin)) return cb(null, true);
    cb(null, false);
  },
  allowedHeaders: ['Content-Type', 'Authorization'],
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  maxAge: 86400,
}));

// Paystack webhook needs raw body
const billing = require('./src/routes/billing');
app.post('/api/billing/webhook', express.raw({ type: '*/*', limit: '1mb' }), billing.webhook);

app.use(express.json({ limit: '4mb' }));

// ---- API routes ----
// Lightweight endpoint for external cron/uptime services.
// It intentionally does not query MongoDB.
app.get('/keepalive', (_req, res) => res.status(200).json({ status: 'ok', service: 'scoutforge' }));

// Existing health endpoint with database status.
app.get('/health', (_req, res) => res.json({ ok: true, rev: BUILD_REV, db: mongoose.connection.readyState === 1 }));
app.use('/api/auth',      require('./src/routes/auth'));
app.use('/api/me',        require('./src/routes/me'));
app.use('/api/campaign',  require('./src/routes/campaign'));
app.use('/api/templates', require('./src/routes/templates'));
app.use('/api/uploads',   require('./src/routes/uploads'));
app.use('/api/tools',     require('./src/routes/tools'));
app.use('/api/referrals', require('./src/routes/referrals'));
app.use('/api/billing',   billing.router);
app.use('/api/share',     require('./src/routes/share'));
app.use('/api',           require('./src/routes/misc'));

// ---- Serve Next.js static export ----
const STATIC = path.join(__dirname, 'public');
app.use(express.static(STATIC, { maxAge: '1y', index: false }));

// Next.js static export uses trailing-slash folders with index.html files.
// Any non-API GET that misses the static middleware gets routed here.
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  // Pass `root` instead of joining an absolute path ourselves: sendFile then resolves
  // and rejects any request whose path (after decoding "..", etc.) would escape STATIC,
  // rather than silently joining it into a path that could read files outside `public`.
  res.sendFile(path.join(req.path, 'index.html'), { root: STATIC }, (err) => {
    if (err) res.sendFile(path.join('404', 'index.html'), { root: STATIC }, (err2) => {
      if (err2) res.status(404).send('Not found');
    });
  });
});

// ---- Error handler ----
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
  if (err.code === 11000) return res.status(409).json({ error: 'Already exists' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

let server;
async function start() {
  // Retry the initial connection instead of exiting on the first hiccup — Atlas and
  // the platform's own networking can both be slow to come up right after a deploy
  // or a cold start, and a hard exit there just causes a crash-loop.
  for (let attempt = 1; ; attempt++) {
    try { await mongoose.connect(cfg.mongoUri, { serverSelectionTimeoutMS: 15000 }); break; }
    catch (e) {
      console.error(`MongoDB connect failed (try ${attempt}):`, e.message);
      if (attempt >= 5) process.exit(1);
      await new Promise((r) => setTimeout(r, 3000 * attempt));
    }
  }
  console.log('MongoDB connected');
  server = app.listen(cfg.port, () => console.log(`Scoutforge listening on port ${cfg.port}`));
  // Node's default keepAliveTimeout (5s) is shorter than the platform's own proxy
  // timeout, which races the proxy into reusing a connection the server already
  // closed — the random 502s this produces look like server instability but are
  // really just a timeout mismatch.
  server.keepAliveTimeout = 120000;
  server.headersTimeout = 125000;
}
start();

process.on('unhandledRejection', (e) => console.error('unhandledRejection:', e));
process.on('SIGTERM', () => {
  // Belt-and-braces: force an exit if a clean shutdown hangs (e.g. on a stuck query).
  setTimeout(() => process.exit(0), 10000).unref();
  if (!server) return process.exit(0);
  server.close(() => mongoose.connection.close().finally(() => process.exit(0)));
});
