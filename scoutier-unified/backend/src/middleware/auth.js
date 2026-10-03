const jwt = require('jsonwebtoken');
const cfg = require('../config');
const { User } = require('../models');
const { tierOf } = require('../lib/plan');

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const signToken = (user) => jwt.sign({ uid: String(user._id) }, cfg.jwtSecret, { expiresIn: '30d' });

const requireAuth = wrap(async (req, res, next) => {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Not signed in' });
  let payload;
  try { payload = jwt.verify(token, cfg.jwtSecret); } catch { return res.status(401).json({ error: 'Session expired' }); }
  const user = await User.findById(payload.uid);
  if (!user) return res.status(401).json({ error: 'Account not found' });
  req.user = user;
  next();
});

const requireElite = (req, res, next) => {
  if (tierOf(req.user) !== 'elite') return res.status(403).json({ code: 'ELITE_REQUIRED', error: 'This feature is available on the Elite plan' });
  next();
};

module.exports = { wrap, signToken, requireAuth, requireElite };
